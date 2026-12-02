package auth

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"html"
	"math/big"
	"net/mail"
	"strings"
	"sync"
	"time"
)

// Email one-time codes: the person types their email, receives a 6-digit code and types it
// back. A code is stored like a magic link (only its hash, in magic_links), so it works once,
// expires, and creates the same session as a sign-in link.

const (
	otpLength      = 6
	otpExpiry      = 10 * time.Minute
	otpMaxAttempts = 5
	otpPrefix      = "otp|"
)

// ErrTooManyAttempts means too many wrong codes were tried since the last code was sent.
var ErrTooManyAttempts = errors.New("too many attempts")

// otpAttempts counts wrong codes per email since the last code was sent. After
// otpMaxAttempts the outstanding code stops working and a new one must be requested.
type otpAttempts struct {
	mu   sync.Mutex
	seen map[string]int
}

var attempts = &otpAttempts{seen: map[string]int{}}

func (a *otpAttempts) reset(email string) {
	a.mu.Lock()
	delete(a.seen, email)
	a.mu.Unlock()
}

// fail records a wrong code and reports whether the email is now locked out.
func (a *otpAttempts) fail(email string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.seen[email]++
	return a.seen[email] >= otpMaxAttempts
}

func (a *otpAttempts) locked(email string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.seen[email] >= otpMaxAttempts
}

func otpToken(organizerID, code string) string {
	return otpPrefix + organizerID + "|" + code
}

func newCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

// RequestOTP finds or creates the organizer and emails them a fresh 6-digit code.
// In development the code is also written to the server log.
func (s *Service) RequestOTP(ctx context.Context, email string) error {
	if _, err := mail.ParseAddress(email); err != nil {
		return ErrInvalidEmail
	}
	organizer, err := s.store.FindOrganizerByEmail(ctx, email)
	if err != nil {
		return fmt.Errorf("find organizer: %w", err)
	}
	if organizer == nil {
		// With signups closed, only admin emails can create an account. Return the same
		// success so the caller cannot tell the cases apart.
		if !s.allowSignups.Load() && !s.cfg.IsAdminEmail(email) {
			return nil
		}
		if organizer, err = s.store.CreateOrganizer(ctx, email); err != nil {
			return fmt.Errorf("create organizer: %w", err)
		}
	}

	code, err := newCode()
	if err != nil {
		return fmt.Errorf("generate code: %w", err)
	}
	expires := time.Now().UTC().Add(otpExpiry)
	if err := s.store.CreateMagicLink(ctx, hashToken(otpToken(organizer.ID, code)), organizer.ID, expires); err != nil {
		return fmt.Errorf("store code: %w", err)
	}
	attempts.reset(email)

	if s.cfg.IsDevelopment() {
		s.logger.Info().Str("email", email).Str("code", code).Msg("sign-in code generated (development mode)")
	}
	if s.sendEmail != nil {
		minutes := int(otpExpiry.Minutes())
		name := html.EscapeString(s.cfg.InstanceName)
		htmlBody := fmt.Sprintf(`<p>Your %s sign-in code is</p><p style="font-size:28px;font-weight:600;letter-spacing:6px">%s</p>`+
			`<p>It expires in %d minutes. If you did not ask for it, you can ignore this email.</p>`, name, code, minutes)
		plain := fmt.Sprintf("Your %s sign-in code is %s\n\nIt expires in %d minutes. If you did not ask for it, you can ignore this email.\n",
			s.cfg.InstanceName, code, minutes)
		if err := s.sendEmail(ctx, email, code+" is your "+s.cfg.InstanceName+" sign-in code", htmlBody, plain); err != nil {
			s.logger.Error().Err(err).Str("email", email).Msg("failed to send sign-in code email")
		}
	}
	return nil
}

// VerifyOTP checks the code for the email and, when it matches, creates a session.
func (s *Service) VerifyOTP(ctx context.Context, email, code string) (*AuthResponse, error) {
	code = strings.TrimSpace(code)
	if len(code) != otpLength || strings.Trim(code, "0123456789") != "" {
		return nil, ErrInvalidToken
	}
	if attempts.locked(email) {
		return nil, ErrTooManyAttempts
	}
	organizer, err := s.store.FindOrganizerByEmail(ctx, email)
	if err != nil {
		return nil, fmt.Errorf("find organizer: %w", err)
	}
	if organizer == nil {
		attempts.fail(email)
		return nil, ErrInvalidToken
	}
	resp, err := s.VerifyMagicLink(ctx, otpToken(organizer.ID, code))
	if errors.Is(err, ErrInvalidToken) {
		if attempts.fail(email) {
			return nil, ErrTooManyAttempts
		}
		return nil, ErrInvalidToken
	}
	if err == nil {
		attempts.reset(email)
	}
	return resp, err
}
