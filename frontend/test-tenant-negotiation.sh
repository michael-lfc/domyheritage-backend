#!/usr/bin/env bash

set -u

BASE_URL="https://domy-heritage-backend-cnux.vercel.app/api/v1"
EMAIL="davidoluwaseun893@gmail.com"
PROPERTY_ID="a7dc6cf7-ffdd-4405-9564-67845045338d"
TEMP_DIR="$(mktemp -d)"

trap 'rm -rf "$TEMP_DIR"' EXIT

echo "=========================================="
echo " DOMYHERITAGE TENANT NEGOTIATION TEST"
echo "=========================================="
echo "Tenant: $EMAIL"
echo "Property: $PROPERTY_ID"
echo

read -rsp "Enter tenant account password: " PASSWORD
echo

LOGIN_BODY="$(
python3 -c '
import json,sys
print(json.dumps({"email":sys.argv[1],"password":sys.argv[2]}))
' "$EMAIL" "$PASSWORD"
)"

echo
echo "Logging in..."

LOGIN_STATUS=$(
curl -sS \
  -o "$TEMP_DIR/login.json" \
  -w "%{http_code}" \
  -X POST "$BASE_URL/user/login" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -d "$LOGIN_BODY"
)

unset PASSWORD LOGIN_BODY

echo "Login HTTP status: $LOGIN_STATUS"

if [ "$LOGIN_STATUS" -lt 200 ] || [ "$LOGIN_STATUS" -ge 300 ]; then
    echo "LOGIN FAILED:"
    python3 -m json.tool "$TEMP_DIR/login.json" 2>/dev/null || cat "$TEMP_DIR/login.json"
    exit 1
fi

TOKEN=$(
python3 - "$TEMP_DIR/login.json" <<'PY'
import json,sys

with open(sys.argv[1]) as f:
    data=json.load(f)

def find_token(obj):
    if isinstance(obj,dict):
        for key in ("access_token","accessToken"):
            if isinstance(obj.get(key),str) and obj[key]:
                return obj[key]
        for value in obj.values():
            result=find_token(value)
            if result:
                return result
    elif isinstance(obj,list):
        for value in obj:
            result=find_token(value)
            if result:
                return result
    return ""

print(find_token(data))
PY
)

if [ -z "$TOKEN" ]; then
    echo "No access token found in login response."
    python3 -m json.tool "$TEMP_DIR/login.json" 2>/dev/null || cat "$TEMP_DIR/login.json"
    exit 1
fi

echo "Login successful."
echo
echo "Sending negotiation request..."

HTTP_STATUS=$(
curl -sS \
  -o "$TEMP_DIR/negotiation.json" \
  -w "%{http_code}" \
  -X POST \
  "$BASE_URL/booking/properties/$PROPERTY_ID/negotiations" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json"
)

echo
echo "=========================================="
echo " NEGOTIATION RESPONSE"
echo "=========================================="
echo
echo "HTTP STATUS: $HTTP_STATUS"
echo

python3 -m json.tool "$TEMP_DIR/negotiation.json" 2>/dev/null \
  || cat "$TEMP_DIR/negotiation.json"

echo
echo "=========================================="
echo " TEST COMPLETED"
echo "=========================================="
