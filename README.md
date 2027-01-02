# F1 Bulletin

> **The timing screen tells you who was fastest. F1 Bulletin connects the pace, strategy, circuit, news, and probabilities that explain why—and asks what comes next.**

<p align="center">
  <a href="https://f1bulletin.pournamiprakash.dev">
    <img src="web/public/readme/f1-bulletin-overview.png" alt="F1 Bulletin probabilistic race prediction dashboard" width="100%" />
  </a>
</p>

<p align="center">
  <strong>Race analytics · News intelligence · Circuit context · Probabilistic predictions</strong><br />
  <a href="https://f1bulletin.pournamiprakash.dev"><strong>Enter the live dashboard →</strong></a>
</p>

F1 Bulletin is a race-weekend intelligence product that brings Formula 1 data and narrative into the same view. It connects what happened on track, what the model expected, what the circuit tends to reward, and what the news cycle is emphasizing.

## Start With a Question

- Who has genuine race pace—and who only looks quick on one lap?
- How much should current form matter at this particular circuit?
- What are tyre strategy and sector performance revealing that the result hides?
- Is the paddock narrative supported by what is happening on track?
- When the prediction was wrong, **how wrong was it?**

Those answers usually live across timing data, standings, race reports, circuit guides, and prediction pages. F1 Bulletin connects them so every signal adds context to the others.

## Why It Matters

A Formula 1 weekend creates more information than a finishing order can explain. The same result can come from raw pace, tyre degradation, track position, circuit characteristics, weather, reliability, or strategy—and each factor changes what the next race might look like.

F1 Bulletin turns those fragments into a connected race story. Lap pace can be read alongside tyre strategy, predictions can be interpreted against circuit demands, and news momentum can be compared with current performance.

The prediction workflow is accountable after the chequered flag. Position error, podium hits, winner accuracy, and probability quality remain visible, so forecasts are evaluated rather than presented as unsupported certainty.

## Choose Your Lens

| Enter through | What you can explore |
|---|---|
| **Intelligence** | Story clusters, driver and constructor sentiment, momentum, risk, and race-weekend signals |
| **Race Analytics** | Lap pace, tyre stints, sectors, sessions, replay data, and driver-level performance |
| **Predictions** | Predicted order, win and podium probabilities, confidence, and completed-race scoring |
| **Circuit Room** | Track character, tyre demand, overtaking difficulty, historical context, and venue specialists |
| **Drivers** | Performance profiles, sentiment, trends, results, and season context |
| **Standings + Calendar** | Championship position, constructor progress, race schedule, and weekend status |
| **Guide** | A clear route into Formula 1 formats, flags, tyres, strategy, points, and terminology |

## How the Prediction Earns Trust

### It adapts as the season develops

Historical priors anchor the model when current-season evidence is limited. As more races are completed, recent performance receives more weight and the model becomes increasingly season-specific.

### It produces probabilities, not false certainty

Monte Carlo simulation estimates win, podium, and finishing-position probabilities instead of stopping at a P1-to-P20 list. Two neighboring drivers can have very different risk profiles even when their predicted positions look similar.

### It understands that circuits change the question

Street circuits, high-degradation races, power-sensitive layouts, and low-overtaking tracks reward different strengths. Circuit context changes how team and driver form should be interpreted.

### It keeps the result in the loop

After actual results arrive, the workflow scores position error, podium calls, winner accuracy, and probability quality. Each race becomes evidence for evaluating the next prediction.

## How News Becomes Intelligence

Snowflake is the warehouse behind the news layer. Articles are modeled in its `RAW` and `MART` schemas, and Snowflake Cortex turns them into intelligence directly in SQL:

| Stage | What Snowflake does |
|---|---|
| **Embed + score** | `EMBED_TEXT_768` vectors and `SENTIMENT` scores for each new article |
| **Cluster** | `VECTOR_COSINE_SIMILARITY` groups related coverage into one story |
| **Summarize** | `COMPLETE` writes cluster summaries, daily briefings, and pre-race snapshots |
| **Detect** | SQL models track news spikes, controversy, 72-hour momentum, regulatory risk, and session chatter |

The SQL lives in [`sql/`](sql), and Python jobs sync the finished tables to Neon Postgres, where the product reads them.

The flow is incremental by design: only new articles are embedded, so the warehouse does little repeat work.

### It keeps running when the warehouse is off

The Snowflake stages run when the warehouse is enabled and reachable. A second pipeline inside Neon covers the same kinds of signals with local embeddings from a compact ONNX model, so the public site stays current either way. It skips unchanged articles, keeps vectors for a bounded period, and guards storage growth.

## From Track to Product

```mermaid
flowchart LR
  subgraph Sources["Data Sources"]
    A["FastF1<br/>laps, stints, telemetry, qualifying"]
    B["Motorsport news feeds"]
    C["F1 calendar + standings"]
  end

  subgraph Orchestration["Orchestration"]
    D["GitHub Actions<br/>scheduled + manual runs"]
  end

  subgraph Processing["Processing + Intelligence"]
    E["Python ETL<br/>race sessions + replay data"]
    F["Prediction workflow<br/>features, priors, simulations, scoring"]
    S["Snowflake + Cortex<br/>embeddings, sentiment, clustering, summaries"]
    G["Neon fallback<br/>local embeddings, clustering, sentiment"]
    H["SQL + deterministic refresh<br/>momentum, risk, weekend summaries"]
  end

  subgraph AppData["App Data Layer"]
    I["Neon Postgres<br/>public app tables"]
  end

  subgraph Product["Next.js Product"]
    J["News intelligence"]
    K["Race analytics"]
    L["Predictions + scoring"]
    M["Circuit context"]
    N["Standings + calendar"]
  end

  D --> E
  D --> F
  D --> S
  D --> G
  D --> H
  B --> S
  B --> G
  B --> H
  A --> E
  E --> F
  E --> I
  F --> I
  S --> I
  G --> H
  H --> I
  C --> I
  I --> J
  I --> K
  I --> L
  I --> M
  I --> N
```

GitHub Actions orchestrates ingestion, intelligence refreshes, session loading, prediction generation, and post-race scoring. Heavy processing stays in Snowflake, Python, and SQL; the public Next.js product reads compact, app-ready data from Neon.

## Built With

- **Product:** Next.js, React, TypeScript, Framer Motion, Vercel
- **Warehouse and AI:** Snowflake, Snowflake Cortex, SQL
- **Data and modeling:** Python, FastF1, FastEmbed, pgvector, Neon Postgres
- **Orchestration:** GitHub Actions

## Origin

The project began as a small FastF1 and Streamlit experiment for lap pace, strategy, sector times, and circuit replay. It grew around a broader product question: what would it look like to connect race data, news, model predictions, and circuit-specific context instead of presenting each one in isolation?

F1 Bulletin is the answer I built: one place to understand what happened, why it mattered, and what the evidence suggests comes next.

## Disclaimer

F1 Bulletin is an independent fan project. It is not affiliated with, endorsed by, or associated with Formula 1, Formula One Management, the FIA, or any Formula 1 team. Names and marks belong to their respective owners.
