# Image files stay out of git; where each one came from is recorded in marvel.db

Most Character images come from Fandom wikis, and those images aren't freely licensed, so the downloaded files go in a git-ignored `images/{kind}/{id}.jpg` folder that a fetch script fills. Where each image came from (its source, the source URL or matched Fandom page title, the Commons author and licence, the fetch date) is kept in a `RecordImage` table in `marvel.db`. Under ADR 0001, that table goes into the regenerated SQL. Hand fixes and attribution are therefore reviewed in git, and anyone can rebuild the image folder by re-running the script.

We rejected three alternatives:
- Committing the images, which the licences don't allow.
- Hotlinking the source URLs, which is fragile, needs a network connection, and Fandom limits automated access.
- A git-ignored manifest file, which would lose hand fixes.
