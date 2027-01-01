# Learning tracks

A Next.js learning platform combines a prerequisite graph with shared notes and moderated questions.

[Which lesson can you start next?](https://danlikendy.github.io/learning-tracks-platform-project/) · [Implementation](app/src/lib/graph.ts)

## Local development

```sh
cd app
npm install
npm run seed
npm run dev
```

Run the seed command only in a fresh workspace. The web app and collaboration service use ports 3000 and 1234. Replace demo credentials before network deployment.

## Read the dependency graph

A lesson can belong to an acyclic graph and still be impossible to start. The platform checks the course structure and the learner’s progress separately.

Open the [interactive example](https://danlikendy.github.io/learning-tracks-platform-project/) with its default inputs. Python has no row in this catalogue. The cycle check ignores that external edge, but Sampling still requires evidence of completion. Give credit for Python and Sampling becomes ready. Evaluation still needs Sampling.

Try adding “Statistics: Evaluation” in place of the last line. That closes a cycle through Metrics. The page rejects invalid graphs before computing progress. A completed topic counts as recorded even when its own history is incomplete.
