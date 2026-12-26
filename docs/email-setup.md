# Sending galleries and quotes by email

The Studio sends emails from your own Gmail address, so they show in your Sent
folder and clients reply to you.

## Connect your mailbox

1. Turn on 2-Step Verification for that Google account. Google only offers app
   passwords to accounts that have it: https://support.google.com/accounts/answer/185833
2. Create an app password at https://myaccount.google.com/apppasswords. Name it
   something like "Caleb's Gallery". Google shows 16 letters, once.
3. In the Studio open **Email**, paste them and press **Connect**. The Studio
   signs in to Gmail to check them, and only then saves them.

The password is stored encrypted with `APP_SECRET` and no page shows it again.
Changing the password of the Google account cancels its app passwords: create a
new one and save it in the same place. Do the same if `APP_SECRET` changes.

## Send

- **A gallery**: in its album, **Send by email**. When you publish a new album the
  same button appears as soon as it is live. You can add a note.
- **A quote**: save it and press **Email**.

Both show the real message, on a computer or a phone, before it goes. **Send me a
test** sends it to your own address. **Email** also shows both templates.

## The public address

`SITE_URL` in `deploy/.env` must be the public address of the site. With
`localhost`, a link would not open for the client: galleries can't be sent
(tests can) and quotes go complete but without their link.

## Settings in a file

`MAIL_USER` and `MAIL_PASSWORD` in `deploy/.env` still work while nothing is
connected in the Studio. For a mailbox outside Gmail, set `MAIL_HOST` and
`MAIL_PORT` there; the address and the password can still go in the Studio.
