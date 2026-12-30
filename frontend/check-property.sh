#!/usr/bin/env bash

set -u

BASE_URL="https://domy-heritage-backend-cnux.vercel.app/api/v1"
EMAIL="davidoluwaseun870@gmail.com"
PROPERTY_ID="a7dc6cf7-ffdd-4405-9564-67845045338d"

TOKEN=""
TEMP_DIR="$(mktemp -d)"

cleanup() {
    rm -rf "$TEMP_DIR"
}

trap cleanup EXIT

echo "=================================================="
echo "       DOMYHERITAGE PROPERTY DIAGNOSTICS"
echo "=================================================="
echo
echo "Property ID: $PROPERTY_ID"
echo "Account: $EMAIL"
echo

read -rsp "Enter your account password: " PASSWORD
echo
echo

echo "Logging in..."

LOGIN_BODY="$(
    python3 -c '
import json, sys
print(json.dumps({"email": sys.argv[1], "password": sys.argv[2]}))
' "$EMAIL" "$PASSWORD"
)"

LOGIN_STATUS="$(
    command curl -sS \
        -o "$TEMP_DIR/login.json" \
        -w "%{http_code}" \
        -X POST \
        "$BASE_URL/user/login" \
        -H "Content-Type: application/json" \
        -H "Accept: application/json" \
        -d "$LOGIN_BODY"
)"

unset PASSWORD LOGIN_BODY

if [ "$LOGIN_STATUS" -lt 200 ] || [ "$LOGIN_STATUS" -ge 300 ]; then
    echo
    echo "LOGIN FAILED - HTTP $LOGIN_STATUS"
    command cat "$TEMP_DIR/login.json"
    exit 1
fi

TOKEN="$(
    python3 - "$TEMP_DIR/login.json" <<'PY'
import json
import sys

with open(sys.argv[1], encoding="utf-8") as f:
    response = json.load(f)

def find_token(value):
    if isinstance(value, dict):
        for key in ("access_token", "accessToken"):
            token = value.get(key)
            if isinstance(token, str) and token:
                return token

        for child in value.values():
            result = find_token(child)
            if result:
                return result

    elif isinstance(value, list):
        for child in value:
            result = find_token(child)
            if result:
                return result

    return None

print(find_token(response) or "")
PY
)"

if [ -z "$TOKEN" ]; then
    echo
    echo "LOGIN RESPONSE DID NOT CONTAIN AN ACCESS TOKEN."
    command cat "$TEMP_DIR/login.json"
    exit 1
fi

echo "Login successful."
echo

request() {
    local METHOD="$1"
    local ENDPOINT="$2"
    local BODY="${3:-}"
    local LABEL="${4:-API REQUEST}"

    local RESPONSE_FILE="$TEMP_DIR/response.json"
    local HTTP_STATUS

    echo
    echo "=================================================="
    echo "$LABEL"
    echo "=================================================="
    echo
    echo "Request: $METHOD $ENDPOINT"
    echo

    if [ -n "$BODY" ]; then
        HTTP_STATUS="$(
            command curl -sS \
                -o "$RESPONSE_FILE" \
                -w "%{http_code}" \
                -X "$METHOD" \
                "$BASE_URL$ENDPOINT" \
                -H "Authorization: Bearer $TOKEN" \
                -H "Content-Type: application/json" \
                -H "Accept: application/json" \
                -d "$BODY"
        )"
    else
        HTTP_STATUS="$(
            command curl -sS \
                -o "$RESPONSE_FILE" \
                -w "%{http_code}" \
                -X "$METHOD" \
                "$BASE_URL$ENDPOINT" \
                -H "Authorization: Bearer $TOKEN" \
                -H "Accept: application/json"
        )"
    fi

    echo "HTTP STATUS: $HTTP_STATUS"
    echo
    echo "RESPONSE:"
    echo "--------------------------------------------------"

    if command -v python3 >/dev/null 2>&1; then
        python3 -m json.tool "$RESPONSE_FILE" 2>/dev/null \
            || command cat "$RESPONSE_FILE"
    else
        command cat "$RESPONSE_FILE"
    fi

    echo
    echo "--------------------------------------------------"
}

run_property_details() {
    request GET \
        "/property/$PROPERTY_ID" \
        "" \
        "PROPERTY - DETAILS"
}

run_property_negotiations() {
    request GET \
        "/property/$PROPERTY_ID" \
        "" \
        "PROPERTY - DETAILS"

    request GET \
        "/booking/properties/$PROPERTY_ID/negotiations" \
        "" \
        "PROPERTY - EXISTING NEGOTIATIONS"
}

run_property_readiness() {
    request GET \
        "/property/$PROPERTY_ID/readiness" \
        "" \
        "PROPERTY - CHECK LISTING READINESS"
}

show_menu() {
    echo
    echo "=================================================="
    echo "             SELECT AN ACTION"
    echo "=================================================="
    echo
    echo "1) Check property details"
    echo "2) Check property details and negotiations"
    echo "3) Check property listing readiness"
    echo "0) Exit"
    echo
    read -rp "Select an option: " OPTION

    case "$OPTION" in
        1)
            run_property_details
            ;;
        2)
            run_property_negotiations
            ;;
        3)
            run_property_readiness
            ;;
        0)
            echo "Exiting..."
            exit 0
            ;;
        *)
            echo "Invalid option. Please select 0, 1, 2, or 3."
            ;;
    esac
}

while true; do
    show_menu
done
