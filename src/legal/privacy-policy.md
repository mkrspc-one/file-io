# FilesystemOne Privacy Policy

**Draft for review. This is not legal advice.**
Last updated: [TO FILL: date of publication]

This policy explains what FilesystemOne collects about you, why, where it goes and how long we keep it. Questions: [TO FILL: privacy contact email].

> Notes for the reviewer are in blockquotes. Remove them before publishing. Each names the finding in `legal/REVIEW.md` it depends on.

## 1. Who we are

FilesystemOne is run by [TO FILL: company legal name], [TO FILL: registered address], company number [TO FILL]. We are the **controller** of your data. Contact: [TO FILL: email]. [TO FILL: EU / UK representative if needed.]

## 2. One account for FilesystemOne and Mollama

FilesystemOne and Mollama share one account and one user database. The same username and password work in both. Mollama can save files into your FilesystemOne folders and, if you ask it to, search them. See the [Mollama Privacy Policy](../mollama/privacy-policy.md).

## 3. The short version

- We store your files and their details so you can keep, share, edit and organise them.
- We do not sell your data, show ads, or use analytics or tracking tools.
- Files are sent to someone else only when you choose: people you share with, groups you join, and outside apps you connect through integrations.

## 4. What we collect and why

### 4.1 Your account

| What | Why | Legal basis |
|---|---|---|
| First name, last name, username, email, optional bio | Create the account, sign you in, show your name to people you share with, and email you | Contract |
| Password, stored as a bcrypt hash, plus hashes of your last 5 passwords | Sign-in, and stopping you from reusing a password | Contract |
| Two-step sign-in secret and backup codes | Checking sign-in codes | Contract |
| Theme choice and colours | Showing the app and emails in your look | Contract |
| Starred files, connections, roles | Features you use | Contract |

### 4.2 Sign-ins and security

For your 20 most recent devices we keep:

- browser and operating system (user agent);
- IP address;
- a device fingerprint;
- when we first and last saw the device.

We use this to warn you by email about sign-ins from a new device. Legal basis: legitimate interest in account security. [TO FILL: depends on fix M7, time limit.]

### 4.3 Your files

We store:

- the files you upload and their content;
- earlier versions of each file;
- names, folders, size and type, tags, descriptions;
- who owns a file, who changed it last, and who may read or write it;
- for audio and video, details read from the file (title, artist, album, year, genre, cover art);
- the live editing state of text documents, so several people can edit at once.

Files are stored in our database. When you delete a file or folder, [TO FILL: depends on fix H4] its content and earlier versions are deleted too. There is no recycle bin: deleting is immediate.

> Today deleting a file removes its record but leaves its content and versions in storage, and the editing state is only emptied. This sentence is untrue until fix H4 ships.

### 4.4 Sharing, groups and comments

When you share a file or folder, the people you share with see it, together with your name and username. Groups keep:

- their members and each member's role;
- the group's name, description and picture;
- the files in the group's folder.

Comments keep the text, its author and the time. When you delete a comment, its text is replaced by "[deleted]". The record that a comment existed stays. [TO FILL: decide whether to delete it fully.]

You receive notifications when someone shares with you or comments. These include the other person's name and the file name, and are deleted after 30 days.

### 4.5 Integrations (connecting outside apps)

You can connect an outside app to your files.

- **Sending out:** we send the app the details of a file (name, path, type, size, tags, description, dates, and your id and username). If you turned it on, we also send the file content. Each delivery is signed so the app can check it came from us. We send only to HTTPS addresses, and never to private network addresses.
- **Letting in:** the app can read the folders you granted with a key. We store only a hash of that key.

We keep a log of the last 20 deliveries (file path, status, error). You choose the app and what it gets. Its own privacy policy then applies. Mollama's file search uses this same mechanism.

> [TO FILL: depends on fix M3] The outgoing app's key and signing secret are stored unencrypted today. Encrypt them before publishing the security section.

### 4.6 Emails

We send account emails: welcome, confirmation, password reset, password changed and new-device alerts. If you write to us through the contact form, we keep what you send to answer you, for [TO FILL].

### 4.7 Server records (logs)

Our servers record each request: time, address, result, timing, IP address, user agent and account id. We delete these after **30 days**. Legal basis: legitimate interest in security and fixing faults.

> [TO FILL: depends on fix H1] Today these records also keep request and reply bodies up to 16 KB each. Those bodies include file names, paths, comments, names and emails. This sentence is untrue until that is fixed.

### 4.8 The desktop app

The FilesystemOne desktop app opens the FilesystemOne website in its own window and keeps your sign-in like a browser does. It can tell the web page your computer's name, system and version, but today the web page does not use or send this. It does not read your files unless you upload them. It does not update itself: you download new versions from GitHub.

## 5. Who receives your data

| Who | What | When |
|---|---|---|
| Render (hosting) | Everything passing through our servers | Always |
| MongoDB Atlas (database and file storage) | All stored data, including your files | Always |
| [TO FILL: Redis host] | Sessions, profile cache, live editing state | Always |
| Google (Gmail SMTP) | Your email address and our emails | When we email you |
| People and groups you share with | The shared files, your name and username | When you share |
| Outside apps you connect | What the integration allows | When you set one up |
| Mollama (our app) | Files you save from Mollama, and folders you choose for its search | When you use it |

Full list with locations: [Data processing summary](data-processing-summary.md). We do not sell or share personal data for advertising.

## 6. Where data is processed

Servers: [TO FILL: Render region]. Database: [TO FILL: Atlas region]. Transfers out of the UK/EU rely on [TO FILL: DPF / SCCs / UK IDTA].

## 7. How long we keep it

| Data | How long |
|---|---|
| Account | Until you delete it [TO FILL: inactive account rule] |
| Files and versions | Until you delete them or your account |
| Comments | Until deleted. [TO FILL: the record of a deleted comment] |
| Device sign-in records | 20 most recent [TO FILL: maximum days] |
| Integration delivery log | Last 20 deliveries |
| Logs | 30 days |
| Notifications | 30 days |
| Reset links | 10 minutes |
| Confirmation links | 24 hours |

## 8. Your rights

You can ask to:

- see your data;
- receive a copy;
- correct it;
- delete it;
- object to or limit how we use it.

You can download your own files at any time. [TO FILL: depends on fixes H2 and H3] You can delete your account, and export your account data, in Settings. Otherwise write to [TO FILL: email]. We answer within one month.

You may complain to the ICO (UK) or your local data protection authority (EU).

California: we do not sell or share personal information, and you have the rights to know, delete and correct.

## 9. Children

FilesystemOne is not for children under [TO FILL: age].

## 10. Security

We protect your data with:

- HTTPS;
- password hashing;
- hashed inbound integration keys;
- sign-in cookies that page scripts cannot read;
- signed integration deliveries;
- blocking of private network addresses.

> [TO FILL: depends on fixes M2, M3] Two items are stored unencrypted today: the two-step sign-in secret and outgoing integration secrets.

## 11. Changes and contact

We will tell you about important changes before they take effect. Contact: [TO FILL: company name, address, email].
