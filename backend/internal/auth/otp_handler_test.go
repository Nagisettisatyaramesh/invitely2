package auth_test

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/kbssrikar7/invitely/backend/internal/testutil"
)

func TestHandleOTPRequest(t *testing.T) {
	env := setupAuthHandler(t)
	rr := testutil.DoRequest(t, env.handler.Routes(), "POST", "/otp/request", map[string]string{"email": "host@example.com"})
	assert.Equal(t, http.StatusOK, rr.Code)

	rr = testutil.DoRequest(t, env.handler.Routes(), "POST", "/otp/request", map[string]string{"email": "nope"})
	assert.Equal(t, http.StatusBadRequest, rr.Code)
}

func TestHandleOTPVerifyWrongCode(t *testing.T) {
	env := setupAuthHandler(t)
	testutil.DoRequest(t, env.handler.Routes(), "POST", "/otp/request", map[string]string{"email": "host@example.com"})
	rr := testutil.DoRequest(t, env.handler.Routes(), "POST", "/otp/verify", map[string]string{"email": "host@example.com", "code": "12345"})
	assert.Equal(t, http.StatusUnauthorized, rr.Code)
	assert.Empty(t, rr.Result().Cookies(), "no session for a wrong code")
}

// A code can only be tried through /otp/verify, which counts attempts; the sign-in link
// endpoint refuses anything shaped like a code token.
func TestHandleVerifyRefusesCodeTokens(t *testing.T) {
	env := setupAuthHandler(t)
	rr := testutil.DoRequest(t, env.handler.Routes(), "POST", "/verify", map[string]string{"token": "otp|someone|123456"})
	assert.Equal(t, http.StatusBadRequest, rr.Code)
}
