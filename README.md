# Festiv-url
A lightweight, zero-backend web app for sending animated, customizable greeting cards for holidays around the world. Powered entirely by URL parameters and modular festival packages, featuring multi-language support, auto light/dark themes (both can also be set manually from the top bar), and custom fonts. Built for instant sharing on GitHub Pages.


## Cards for groups
In the builder, choose **A group** to write to a whole chat instead of one person. Pick the type of group (everyone, family, friends, colleagues, or someone you are celebrating together), choose a suggested message, then copy the ready-made chat text or open it in WhatsApp.

- URL parameter: `g=everyone|family|friends|colleagues|honoree` (`m` selects the suggested message). Links without `g` work as before.
- Suggested messages: `group.messages` for each language in `i18n/ui.json`.
- A festival package can set its preferred type with `defaults.group` (e.g. birthdays use `honoree`).
