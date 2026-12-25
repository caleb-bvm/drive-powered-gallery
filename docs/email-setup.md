# Sending quotes by email

The Studio sends quotes from your own Gmail address, so they show in your Sent
folder and clients reply to you. It stays off until you add two settings.

1. Turn on 2-Step Verification for that Google account. Google only offers app
   passwords to accounts that have it: https://support.google.com/accounts/answer/185833
2. Create an app password at https://myaccount.google.com/apppasswords. Name it
   something like "Caleb's Gallery". Google shows 16 letters, once.
3. In `deploy/.env` write:

   ```
   MAIL_USER=your-address@gmail.com
   MAIL_PASSWORD=the 16 letters
   ```

4. From `deploy/`, run `docker compose up -d --build`.

Test it by making a quote for yourself: write your own address as the client's
email, save, press **Email** and then **Send it**.

- The email carries the whole quote. It also has the private link, with its
  Accept button, once `SITE_URL` in `deploy/.env` is the public address of the
  site. With `localhost` the link is left out, because it wouldn't open for the client.
- Changing the password of the Google account cancels its app passwords. Create
  a new one and replace `MAIL_PASSWORD`.
- For a mailbox outside Gmail, also set `MAIL_HOST` and `MAIL_PORT`.
