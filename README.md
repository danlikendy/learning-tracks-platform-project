# Learning tracks

A Next.js learning platform combines a prerequisite graph with shared notes and moderated questions.

[Interactive example](https://danlikendy.github.io/learning-tracks-platform-project/) · [Code reference](app/package.json)

## Local development

```sh
cd app
npm install
npm run seed
npm run dev
```

Run the seed command only in a fresh workspace. The web app and collaboration service use ports 3000 and 1234. Replace demo credentials before network deployment.

## Example

When a lesson depends on two tracks, a shared prerequisite should count only once. Count the union of both prerequisite sets. A real graph traversal must also reject cycles. The example runs entirely in the browser and uses synthetic inputs.
