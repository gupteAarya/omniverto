# Omniverto

<p align="start">
  <a href="https://skillicons.dev">
    <img src="https://skillicons.dev/icons?i=react,ts,vite,css,github" alt="React, TypeScript, Vite, CSS and GitHub" />
  </a>
</p>

<a href="https://omniverto.vercel.app/?workspace">
  <img width="1024" height="500" alt="Omniverto. One request. Every step. 414 tools right in your browser." src="docs/assets/omniverto.png" />
</a>

**[Open Omniverto](https://omniverto.vercel.app/?workspace)** · [Browse all 414 tools](https://omniverto.vercel.app/tools/) · [Download the Chrome extension](https://omniverto.vercel.app/omniverto-chrome.zip)

**Omniverto brings 414 file tools into one browser workspace.** Drop in your files, pick a tool or tell Verto what you want to do.

[Run locally](#run-locally) · [Install the Chrome extension](#chrome-extension) · [Explore the guide](docs/guide.md) · [Deploy on Vercel](docs/vercel.md)

## The Problem

An application form asks for a JPG under 200 KB. Your photo is a PNG, it's too wide, and you only find out about the size limit after you've picked the file. One upload turns into three separate edits, a handful of tabs and a folder full of almost identical downloads.

## How Omniverto works

With **Smart Upload**, open the Chrome extension on the form and choose the photo field. Check the requirements it picked up, adjust the crop or size, and compare the result with the original. If the photo already fits, you can keep it unchanged. You decide when to attach it.

For bigger jobs, drop a set of photos into Omniverto and ask **Verto** to handle the steps.

> Resize to 800px then export as JPG and WebP and zip

Verto builds an editable plan. Change the width, add a watermark or remove a format before you run it. Bookmark the steps to use them again with a different set of files.

## Features

| What you need | What you can do |
| --- | --- |
| Photos and screenshots | Crop by dragging, remove backgrounds, frame screenshots in device mockups and cover sensitive details. |
| PDFs and documents | Merge files, rearrange pages, read scans with OCR or extract pages containing a keyword. |
| Video, audio and GIFs | Trim on a timeline, find silent sections, adjust playback speed and make GIFs. |
| Code and data | Format JSON, test regular expressions, generate icons and convert spreadsheets. |
| Folders and archives | Find large files, generate a folder tree or pull individual files out of a ZIP. |

**Tool Suites** put your favourites first. Start with General, Developer, Student & Applicant, Creator, Photography & Design or Business & Office. Pin and reorder tools or build your own suite. All tools stay available.

## Privacy

File processing runs on your device. You can use the workspace without an account or API key. Verto understands common requests locally and can use on-device AI in supported browsers. [Optional cloud planning](docs/guide.md#optional-cloud-planning) is off by default.

When you attach a file with Smart Upload, the destination website receives it and may upload it immediately. Omniverto leaves form submission to you.

## Run locally

Install Node.js 22.12 or newer and Google Chrome for the browser tests.

```sh
git clone https://github.com/gupteAarya/omniverto.git
cd omniverto
npm ci
npm run dev
```

Open the address Vite prints. For a production build and the automated checks, run `npm run build` followed by `npm test`. See the [test setup](docs/guide.md#tests) for Chromium and FFmpeg.

## Chrome extension

The extension adds 29 browser tools, including full-page capture, colour and font inspection, table extraction and QR scanning. Use **Alt+Shift+O** to open the panel.

1. Choose **Chrome extension → Download ZIP** in Omniverto.
2. Extract the ZIP to a folder you'll keep.
3. Open `chrome://extensions`, enable **Developer mode** and select **Load unpacked**.
4. Choose the folder containing `manifest.json`. Open the extension's **Settings** to customise shortcuts.

[Try Smart Upload on a practice form](https://omniverto.vercel.app/smart-upload-demo.html) · [File limits and supported formats](docs/guide.md#files-and-exports)

## License

Omniverto's source code is available under the [MIT License](LICENSE). Third-party libraries, fonts and bundled assets retain their own licences.
