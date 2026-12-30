#!/usr/bin/env bash

set -u

BASE_URL="https://domy-heritage-backend-cnux.vercel.app/api/v1"

read -rp "Account email: " EMAIL
read -rsp "Account password: " PASSWORD
echo

LOGIN_BODY=$(EMAIL="$EMAIL" PASSWORD="$PASSWORD" python3 -c '
import json, os
print(json.dumps({
    "email": os.environ["EMAIL"],
    "password": os.environ["PASSWORD"]
}))
')

unset PASSWORD

echo
echo "Select what to test:"
echo "1. All read-only negotiation APIs"
echo "2. Property negotiations - GET all tenant conversations"
echo "3. Negotiation details - GET individual conversation"
echo "4. Send negotiation message"
echo "5. All APIs including message sending"

read -rp "Enter choice [1-5]: " CHOICE

API_DIR="${TMPDIR:-/tmp}"
TOKEN_FILE=$(mktemp "$API_DIR/domy-token.XXXXXX")
LOGIN_RESPONSE=$(mktemp "$API_DIR/domy-login.XXXXXX")
RESPONSE_FILE=$(mktemp "$API_DIR/domy-response.XXXXXX")

cleanup() {
    rm -f "$TOKEN_FILE" "$LOGIN_RESPONSE" "$RESPONSE_FILE"
}
trap cleanup EXIT

echo
echo "=== 1. LOGIN ==="

LOGIN_STATUS=$(curl -sS --connect-timeout 15 --max-time 60 -X POST "$BASE_URL/user/login" -H "Content-Type: application/json" -H "Accept: application/json" -d "$LOGIN_BODY" -o "$LOGIN_RESPONSE" -w "%{http_code}")

unset LOGIN_BODY

echo "Login HTTP status: $LOGIN_STATUS"

if [[ ! "$LOGIN_STATUS" =~ ^2 ]]; then
    echo "Login failed. Response:"
    cat "$LOGIN_RESPONSE"
    echo
    exit 1
fi

TOKEN=$(python3 - "$LOGIN_RESPONSE" <<'PY'
import json, sys

try:
    with open(sys.argv[1], encoding="utf-8") as f:
        data = json.load(f)

    def find_token(obj):
        if isinstance(obj, dict):
            for key in ("access_token", "accessToken"):
                value = obj.get(key)
                if isinstance(value, str) and value:
                    return value
            for value in obj.values():
                result = find_token(value)
                if result:
                    return result
        elif isinstance(obj, list):
            for value in obj:
                result = find_token(value)
                if result:
                    return result
        return None

    print(find_token(data) or "")
except Exception:
    print("")
PY
)

if [[ -z "$TOKEN" ]]; then
    echo "No access token found in login response."
    cat "$LOGIN_RESPONSE"
    exit 1
fi

printf '%s' "$TOKEN" > "$TOKEN_FILE"
unset TOKEN

echo "Login successful. Access token acquired and hidden."

echo
echo "=== ACCOUNT ROLE VERIFICATION ==="

ROLE_RESPONSE=$(mktemp "$API_DIR/domy-role.XXXXXX")

ROLE_STATUS=$(curl -sS --connect-timeout 15 --max-time 60 \
    "$BASE_URL/user/fetch-user" \
    -H "Authorization: Bearer $(cat "$TOKEN_FILE")" \
    -H "Accept: application/json" \
    -o "$ROLE_RESPONSE" -w "%{http_code}")

echo "User profile HTTP status: $ROLE_STATUS"
echo "Authenticated account details:"

python3 -m json.tool "$ROLE_RESPONSE" 2>/dev/null || cat "$ROLE_RESPONSE"

echo

echo
echo "=== 2. NEGOTIATION DETAILS ==="

read -rp "Property UUID: " PROPERTY_ID
read -rp "Negotiation UUID: " NEGOTIATION_ID

if [[ -z "$PROPERTY_ID" || -z "$NEGOTIATION_ID" ]]; then
    echo "Both UUIDs are required."
    exit 1
fi

request() {
    local METHOD="$1"
    local API_PATH="$2"
    local BODY="${3:-}"
    local DESCRIPTION="$4"

    echo
    echo "========================================"
    echo "$DESCRIPTION"
    echo "========================================"
    echo "Request: $METHOD $API_PATH"

    local CURL_ARGS=(
        -sS
        --connect-timeout 15
        --max-time 60
        -X "$METHOD"
        "$BASE_URL$API_PATH"
        -H "Authorization: Bearer $(cat "$TOKEN_FILE")"
        -H "Accept: application/json"
    )

    if [[ -n "$BODY" ]]; then
        CURL_ARGS+=(
            -H "Content-Type: application/json"
            -d "$BODY"
        )
    fi

    local STATUS
    STATUS=$(curl "${CURL_ARGS[@]}" -o "$RESPONSE_FILE" -w "%{http_code}")

    echo "HTTP status: $STATUS"
    echo "Response body:"

    python3 - "$RESPONSE_FILE" <<'PY'
import json, sys

try:
    with open(sys.argv[1], encoding="utf-8") as f:
        print(json.dumps(json.load(f), indent=2, ensure_ascii=False))
except Exception:
    with open(sys.argv[1], encoding="utf-8", errors="replace") as f:
        print(f.read())
PY

    if [[ "$STATUS" =~ ^2 ]]; then
        echo "Result: SUCCESS"
    else
        echo "Result: FAILED OR UNAUTHORIZED"
    fi
}

run_property_negotiations() {
    request GET "/booking/properties/$PROPERTY_ID/negotiations" "" "GET PROPERTY NEGOTIATIONS"
}

run_negotiation_details() {
    request GET "/booking/negotiations/$NEGOTIATION_ID" "" "GET NEGOTIATION DETAILS"
}

run_send_message() {
    echo
    echo "WARNING: This creates a real message in the negotiation."

    read -rp "Test message: " TEST_MESSAGE

    if [[ -z "$TEST_MESSAGE" ]]; then
        echo "Message cannot be empty."
        return
    fi

    read -rp "Confirm sending? (yes/no): " CONFIRM

    if [[ "$CONFIRM" != "yes" ]]; then
        echo "Cancelled."
        return
    fi

    MESSAGE_BODY=$(TEST_MESSAGE="$TEST_MESSAGE" python3 -c '
import json, os
print(json.dumps({"body": os.environ["TEST_MESSAGE"]}))
')

    request POST "/booking/negotiations/$NEGOTIATION_ID/messages" "$MESSAGE_BODY" "SEND NEGOTIATION MESSAGE"
}

case "$CHOICE" in
    1)
        run_property_negotiations
        run_negotiation_details
        ;;
    2)
        run_property_negotiations
        ;;
    3)
        run_negotiation_details
        ;;
    4)
        run_send_message
        ;;
    5)
        run_property_negotiations
        run_negotiation_details
        run_send_message
        ;;
    *)
        echo "Invalid choice."
        exit 1
        ;;
esac

echo
echo "=== NEGOTIATION API TEST COMPLETED ==="
