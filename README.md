# Yosemite for Claude

A mod for the Claude desktop app. It puts Yosemite Valley (El Capitan, Half Dome and a waterfall) behind the conversation, and the valley moves from midday to night as the session's context fills up. It also adds a **Text size** dropdown just above the message box.

## Commands

- `/yosemite day`, `golden`, `sunset`, `alpenglow`, `dusk`, `night`, or a number `0`–`24`: pick a time of day.
- `/yosemite auto`: follow the context again (midday when fresh, night at auto-compact).
- `/yosemite tour`: walk from midday to night in about 40 seconds.
- `/yosemite sound on` / `off`: ambient wind, river, crickets and owls (click the speaker in the title bar to hear it).
- `/yosemite colors off`: keep the valley but use the app's own colors.
- `/textsize`: show or hide the Text size dropdown. Your size is remembered across sessions.

If macOS **Increase contrast** is on (System Settings → Accessibility → Display), the app keeps its plain look and ignores the text sizes. Turn it off, then quit and reopen Claude.

## Install

In a terminal (Terminal on a Mac), run:

```bash
claude plugin install yosemite --marketplace tromano175/claude-yosemite
```

Then quit and reopen the Claude app and start a new session.

Don't install it beside another mod that sets a theme: there is one theme per session, and each would wipe the other's.
