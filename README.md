<img src="packages/ui/assets/icon.svg" alt="" width="96" />

# Shotjay

Find any moment in your own footage. Shotjay looks at your videos and photos once, remembers what is in
them, and lets you search by what a shot shows, who is in it, what was said or how it feels. Everything
runs on your computer, and your files are never changed.

**Status: early.** The app finds the videos and photos in your folders, splits the videos into moments of
a few seconds, and measures how sharp, steady and well lit they are. You can look through all moments,
filter them and play them. You can search by describing a shot, by mood (English or Persian words), or by
the name of a file, folder or camera, and find moments that look like another one or like a picture of
your own. This needs a search model, which the app downloads once after asking (504 MB). Descriptions work
best in English and Persian; other languages are understood by the model but have not been measured here.

It also writes down what is said, so that you can find a sentence by typing a part of it. You choose the
languages of your footage, out of more than 70, and the app downloads the speech models for them after
asking (36 MB for Persian and English, about 35 MB for each further group of languages). Only Persian and
English have been tried.

It groups the faces in your footage. You give a group a name, and then find that person by typing the name,
also together with what you look for. This needs two face models, downloaded once after asking (39 MB).
Faces and names stay in the folder of your library, and you can delete all of them in Settings.

You can collect moments in a reel, put them in order, choose the seconds of each, and export the list
as OpenTimelineIO, CSV or JSON into the `exports` folder of the library. The timeline opens in Kdenlive.
Other editors have not been tried.
Shotjay can also make an MP4 of a reel itself: the shots one after another in 1920×1080, with their own
sound and corrected colors, without music or transitions.

Shotjay can also make a **film** from a wish: you choose a genre (wedding, romance, comedy, action or silent
film), people, a length and music, and it finds the moments, follows the faces, cuts to the beat, adds effects,
words and sounds, and gives an MP4 in 1920×1080. With a language model of your choice (a key for OpenRouter,
Anthropic, OpenAI or Google, a model on your computer with Ollama or LM Studio, or a command line tool) the film
gets a story. Without one, you get a montage to the beat. The model reads your wish and words about the moments,
without the names of people. It sees small pictures of your footage and of the film, with the words in it, only if
you allow it, and each film has a spending limit. The online services have not been tried with a real key yet.
Songs come from your files or, with [yt-dlp](https://github.com/yt-dlp/yt-dlp) on your computer, from YouTube.
You need the right to use them. Settings can install the tools for this.

Your own agent, such as Claude Code, can search the library, build reels, direct films and suggest labels through
[MCP](https://modelcontextprotocol.io). This is off until you turn it on in Settings, works only on this
computer and needs a key that the app copies for you. An agent cannot delete a reel, change your folders
or name people, and it gets no names of people and no spoken words unless you allow that. What an agent
with a cloud model reads leaves your computer: thumbnails, and the names of files and folders.

You can mark moments as favorites, hide a moment or a whole file, and correct what Shotjay says about a
moment: its mood, shot size, place and time of day. What you say stays, also when a file is looked
through again.

When the clock of a camera was wrong, you say when one of its pictures was really taken, and the dates of
all its files are corrected. Search can then keep to the days you choose.

It cannot search by text that is visible in a picture yet. See the
[design](docs/plans/2026-12-24-shotjay-design.md) for what it will do, and the
[plan](docs/plans/2026-12-24-shotjay-plan.md) for the order.

## Install it

Take `Shotjay-Setup-<version>.exe` for Windows from the
[releases](https://github.com/Aryan-mor/shotjay/releases). It installs for the current user, without
administrator rights. It is not signed yet, so Windows may warn about it. Shotjay also needs
[ffmpeg](https://ffmpeg.org): Settings can install it.

## Run it from the source

Needs Node 24+, pnpm, and [ffmpeg](https://ffmpeg.org) with ffprobe on the `PATH`.

```sh
pnpm install
pnpm dev
```

The first run downloads Electron.

To make the installer yourself, run `pnpm --filter @apps/desktop build:installer`. It is written to
`apps/desktop/release`.

## Layout

| Path                | What                                                           |
| ------------------- | -------------------------------------------------------------- |
| `apps/desktop`      | Electron app: main process, indexer process, preload, React UI |
| `packages/audio`    | Beats of a song, made sounds and the mix of a film             |
| `packages/core`     | Commands and the indexing queue                                |
| `packages/db`       | SQLite tables, queries and migrations                          |
| `packages/film`     | The film plan, genres, checks and camera                       |
| `packages/media`    | Reads videos and photos with ffprobe and ffmpeg                |
| `packages/mcp`      | Offers the commands to agents                                  |
| `packages/services` | Language models of the user, keys and the spending limit       |
| `packages/speech`   | Speech recognition with tinyasr, without a database            |
| `packages/vision`   | The search and face models, their download and vectors         |
| `packages/ui`       | shadcn/ui components, the theme and the icon                   |
| `docs`              | Design, plan and coding rules                                  |

## Checks

```sh
pnpm lint          # 0 warnings allowed
pnpm check-types
pnpm test
pnpm build
pnpm format:check
```

## License

[GPL-3.0](LICENSE).

- Components in `packages/ui` come from [shadcn-admin](https://github.com/satnaing/shadcn-admin)
  (MIT, [license](packages/ui/LICENSE-shadcn-admin)), with changes.
- The setup and coding rules come from
  [ts-clean-starter](https://github.com/Aryan-mor/ts-clean-starter).
