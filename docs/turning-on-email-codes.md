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

## What the email looks like today

Confirmed on 2026-12-24, from a real reset request. The mail contained a link and no
digits:

```
https://oibfmuwjzzbqtybwafxa.supabase.co/auth/v1/verify
  ?token=…&type=recovery&redirect_to=http://localhost:3000
```

That is the stock template, and it is exactly the problem: the app asks for six digits
that are not in the message.

Two things to notice beyond the missing code.

**Treat that link as a password.** Anyone who opens it gets a signed-in session on the
account and can set a new password — it is a one-time credential, not a tracking link.
Do not forward one or paste it into a chat; if one escapes, open it yourself to spend it,
or change the password.

**`redirect_to=http://localhost:3000` is Supabase's default Site URL**, and it has never
been set for this project. On a laptop it lands on nothing; on a phone it lands on
nothing. Once the code is in the template this stops mattering for Bespa, because the app
never follows the link — but it is worth setting under **Authentication → URL
Configuration** so the mail is not pointing people at a dead address.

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

## SMTP comes first, not later

**The two template edits above cannot be made until custom SMTP is configured.** The
dashboard greys out the body and the source toggle and says "Set up custom SMTP to edit
templates".

That is not a misconfiguration. Supabase stopped allowing template editing on the free
tier for projects created on or after **3 June 2026**; `bespa` was created 2026-10-16, so
it falls on the locked side. Projects older than the cutoff keep the ability, which is
why most guides on the internet do not mention this.

It would be needed anyway. The built-in sender is capped at roughly **two emails an hour
across the whole project** and does not promise delivery — three villages signing up over
a weekend would exhaust it in minutes. So this is the thing standing between the app and
working email sign-up, not a refinement for later.

### Brevo, which needs no domain

Free, no card, about 300 messages a day, and it verifies a **single address** rather than
a domain — which matters, because Bespa has no domain yet.

1. **Verify a sender.** Brevo → *Senders, Domains & Dedicated IPs* → *Senders* → add the
   address you want mail to come from. Brevo emails it a confirmation link; click it.
2. **Make an SMTP key.** Brevo → *SMTP & API* → *SMTP* tab → generate one. It is shown
   once. This is not your account password.
3. **Fill in Supabase**, under *Authentication → Emails → SMTP Settings*, with Enable
   Custom SMTP on:

   | Field | Value |
   |---|---|
   | Host | `smtp-relay.brevo.com` |
   | Port | `587` |
   | Username | the login on Brevo's SMTP page (usually the account email) |
   | Password | the SMTP key from step 2 |
   | Sender email | the address verified in step 1 |
   | Sender name | `Bespa` |

4. **Save.** The template editor unlocks, and the two edits above become possible.

**Expect the From address to be rewritten.** With a free mailbox such as Gmail as the
sender, Brevo substitutes an `@brevosend.com` address, because it cannot sign mail as
Gmail. Acceptable for a pilot of three villages who are told what to expect; the fix is a
real domain, verified with DKIM, before any wider rollout.

While you are in that panel, raise **Rate limit for sending emails** — the default after
enabling SMTP is far below what Brevo allows, and it is the project's cap, not Brevo's.
