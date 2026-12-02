package auth

import (
	"context"
	"regexp"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// requestCode asks for a code and returns the one that was emailed.
func requestCode(t *testing.T, svc *Service, email string) string {
	t.Helper()
	var plain string
	svc.SetEmailSender(func(ctx context.Context, to, subject, htmlBody, plainBody string) error {
		plain = plainBody
		return nil
	})
	require.NoError(t, svc.RequestOTP(context.Background(), email))
	code := regexp.MustCompile(`\b\d{6}\b`).FindString(plain)
	require.Len(t, code, 6, "the email carries a 6-digit code")
	return code
}

func TestOTPSignsIn(t *testing.T) {
	svc, store := setupAuth(t)
	code := requestCode(t, svc, "host@example.com")

	resp, err := svc.VerifyOTP(context.Background(), "host@example.com", code)
	require.NoError(t, err)
	assert.NotEmpty(t, resp.Token)
	assert.Equal(t, "host@example.com", resp.Organizer.Email)

	// The session works.
	org, err := svc.ValidateSession(context.Background(), resp.Token)
	require.NoError(t, err)
	found, _ := store.FindOrganizerByEmail(context.Background(), "host@example.com")
	assert.Equal(t, found.ID, org.ID)
}

func TestOTPWorksOnce(t *testing.T) {
	svc, _ := setupAuth(t)
	code := requestCode(t, svc, "once@example.com")
	_, err := svc.VerifyOTP(context.Background(), "once@example.com", code)
	require.NoError(t, err)
	_, err = svc.VerifyOTP(context.Background(), "once@example.com", code)
	assert.ErrorIs(t, err, ErrInvalidToken)
}

func TestOTPIsTiedToTheEmail(t *testing.T) {
	svc, _ := setupAuth(t)
	code := requestCode(t, svc, "a@example.com")
	requestCode(t, svc, "b@example.com")
	_, err := svc.VerifyOTP(context.Background(), "b@example.com", code)
	assert.ErrorIs(t, err, ErrInvalidToken)
}

func TestOTPLocksAfterWrongCodes(t *testing.T) {
	svc, _ := setupAuth(t)
	code := requestCode(t, svc, "lock@example.com")
	wrong := "000000"
	if code == wrong {
		wrong = "111111"
	}
	for i := 0; i < otpMaxAttempts-1; i++ {
		_, err := svc.VerifyOTP(context.Background(), "lock@example.com", wrong)
		assert.ErrorIs(t, err, ErrInvalidToken)
	}
	_, err := svc.VerifyOTP(context.Background(), "lock@example.com", wrong)
	assert.ErrorIs(t, err, ErrTooManyAttempts)
	// Even the right code no longer works until a new one is sent.
	_, err = svc.VerifyOTP(context.Background(), "lock@example.com", code)
	assert.ErrorIs(t, err, ErrTooManyAttempts)

	fresh := requestCode(t, svc, "lock@example.com")
	_, err = svc.VerifyOTP(context.Background(), "lock@example.com", fresh)
	assert.NoError(t, err)
}

func TestOTPRejectsMalformedCodes(t *testing.T) {
	svc, _ := setupAuth(t)
	requestCode(t, svc, "x@example.com")
	for _, c := range []string{"", "12345", "1234567", "abcdef", "12 456"} {
		_, err := svc.VerifyOTP(context.Background(), "x@example.com", c)
		assert.ErrorIs(t, err, ErrInvalidToken, c)
	}
}

func TestOTPInvalidEmail(t *testing.T) {
	svc, _ := setupAuth(t)
	assert.ErrorIs(t, svc.RequestOTP(context.Background(), "not-an-email"), ErrInvalidEmail)
}
