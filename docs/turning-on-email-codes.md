# Turning on email codes

Bespa asks for a **six-digit code** when you sign up and when you reset a password. The
code is already in the email Supabase sends — but only if the template asks for it. Until
you do the two edits below, the emails carry a link and no digits, and the app will be
asking for something that is not there.

This takes about five minutes and only has to be done once.

## Why a code and not the link

The link works, on a laptop. On a phone it does not finish the job.

Tapping it opens Chrome. Chrome signs you in — to Chrome. Bespa is still sitting behind
it, still signed out, and there is no way from that web page back into the app. On a
handset with three browsers installed and a mail app that may not be the one holding
that address, this is where sign-up ends.

A code never leaves the screen you are already on. It also survives being read aloud:
somebody whose email is on a relative's phone can be told the six digits down the line,
which a link cannot do.

## The two edits

Go to the Supabase dashboard for the project, then **Authentication → Emails** (older
dashboards call it *Email Templates*).

### 1. Confirm signup

Find `{{ .ConfirmationURL }}` in the body and add the token beside it:

```html
<h2>Confirm your email</h2>

<p>Your Bespa code is:</p>
<p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>

<p>Enter it in the app to finish signing up. It expires in an hour.</p>
```

### 2. Reset password

Same idea, in the template named **Reset password**:

```html
<h2>Reset your password</h2>

<p>Your Bespa code is:</p>
<p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>

<p>Enter it in the app with your new password. It expires in an hour.</p>
```

**Keep the link if you like.** `{{ .ConfirmationURL }}` and `{{ .Token }}` are two ways to
present the same one-time token, and both keep working. Leaving the link in costs
nothing and helps anyone reading their mail on a computer.

## Checking it worked

Sign up in the app with an address you can read, and look at what arrives. If you see six
digits, you are done. If you see only a link, the template did not save — the dashboard
is easy to leave without pressing **Save changes** at the bottom of the panel.

## The one setting this depends on

**Authentication → Providers → Email → Confirm email** has to be **on**. It is, as of
2026-12-24 — `mailer_autoconfirm` reads `false`, which is the same statement the other
way round. With it off, Supabase signs people in immediately, sends no confirmation mail
at all, and the verify screen never appears.

You can check without opening the dashboard:

```bash
curl -s "https://oibfmuwjzzbqtybwafxa.supabase.co/auth/v1/settings" -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY"
```

## About the sending limit

Supabase's built-in mail server is for development. It is rate-limited to a handful of
messages an hour across the whole project, and it does not promise delivery — mail from
it lands in spam often.

Three villages signing up over a weekend will exceed it. That is what a custom SMTP
server is for, and it is a separate job: a provider, a verified sending domain, and four
fields in **Authentication → Emails → SMTP Settings**. Until then, expect a code to take
a minute and tell people to look in their spam folder — which is what the verify screen
already says.
