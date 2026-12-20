import { getDatabase } from '../storage/db.js';
import { generateId } from '../utils/id.js';

export async function getTestSets() {
  const db = await getDatabase();
  return await db.getAll('testSets');
}

export async function saveTestSet(testSet) {
  const db = await getDatabase();
  const item = {
    id: testSet.id || generateId('tset'),
    name: testSet.name || 'Benchmark Evaluation Set',
    pairs: testSet.pairs || [],
    createdAt: testSet.createdAt || new Date().toISOString()
  };
  await db.put('testSets', item);
  return item;
}

export async function deleteTestSet(id) {
  const db = await getDatabase();
  await db.delete('testSets', id);
}

export async function generateSyntheticTestSet(chunks, llmCall, count = 5) {
  if (!chunks || chunks.length === 0 || !llmCall) return [];

  // Pick diverse chunks across pages
  const step = Math.max(1, Math.floor(chunks.length / count));
  const sampledChunks = [];
  for (let i = 0; i < chunks.length && sampledChunks.length < count; i += step) {
    sampledChunks.push(chunks[i]);
  }

  const generatedPairs = [];

  for (const chunk of sampledChunks) {
    const prompt = `Based on the following document passage, formulate:
1. One specific, realistic question that a user would ask about the information.
2. The exact, concise ground truth answer supported by the text.

Passage:
"""
${chunk.text.slice(0, 800)}
"""

Respond STRICTLY in valid JSON:
{
  "question": "What is ...",
  "groundTruth": "According to the passage, ..."
}`;

    try {
      const response = await llmCall(prompt);
      const match = response.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.question && parsed.groundTruth) {
          generatedPairs.push({
            id: generateId('pair'),
            question: parsed.question,
            groundTruth: parsed.groundTruth,
            chunkId: chunk.id,
            sourceDoc: chunk.docName || 'Document'
          });
        }
      }
    } catch (e) {
      console.warn('Synthetic Q&A generation item skipped:', e);
    }
  }

  return generatedPairs;
}

export function getStandard25QuestionBenchmark() {
  return [
    { question: "What is the primary objective or main thesis of the document?", groundTruth: "The document establishes the core methodology and empirical findings for the domain." },
    { question: "What specific quantitative metrics or KPIs are reported in the results?", groundTruth: "The key quantitative figures, percentages, and performance indicators reported in the text." },
    { question: "What methodology, architecture, or algorithmic framework was utilized?", groundTruth: "The specific procedural workflow, model architecture, and pipeline described." },
    { question: "What were the baseline systems or previous benchmarks compared against?", groundTruth: "The prior art, existing industry benchmarks, and comparative control groups." },
    { question: "What datasets or empirical corpora were used in the evaluation?", groundTruth: "The exact evaluation datasets, sample sizes, and collection parameters cited." },
    { question: "What were the primary hardware and compute specifications required?", groundTruth: "The computing infrastructure, accelerators, and deployment hardware mentioned." },
    { question: "What key assumptions or boundary constraints does the approach make?", groundTruth: "The explicit prerequisites, conditions, and assumptions outlined by the authors." },
    { question: "What limitations, failure modes, or risks are acknowledged in the discussion?", groundTruth: "The documented constraints, corner cases, and areas requiring caution." },
    { question: "How does the proposed solution handle errors, anomalies, or outliers?", groundTruth: "The error mitigation strategy, validation checks, and fallback mechanisms." },
    { question: "What specific hyperparameters, thresholds, or configurations were selected?", groundTruth: "The explicit tuning parameters, learning rates, or cutoff values reported." },
    { question: "What statistical significance or confidence intervals are reported?", groundTruth: "The p-values, standard deviations, and error margins stated in the analysis." },
    { question: "What are the security, privacy, or ethical considerations addressed?", groundTruth: "The data privacy safeguards, compliance measures, and security protocols." },
    { question: "What were the ablation study findings regarding individual components?", groundTruth: "The incremental contributions and ablation results for each module." },
    { question: "What are the computational complexity and runtime latency characteristics?", groundTruth: "The algorithmic complexity, throughput rates, and observed response latencies." },
    { question: "What storage or memory footprint is required during operation?", groundTruth: "The cache sizes, RAM requirements, and persistent storage demands specified." },
    { question: "What are the exact definitions of the core technical terms and acronyms?", groundTruth: "The formal definitions provided in the text for domain-specific terminology." },
    { question: "How does the system perform under scale or high concurrency stress?", groundTruth: "The scalability benchmarks, stress testing behavior, and degradation limits." },
    { question: "What data preprocessing, tokenization, or cleaning steps were applied?", groundTruth: "The data ingestion pipeline, filtering heuristics, and normalization techniques." },
    { question: "What external APIs, libraries, or dependencies are integrated?", groundTruth: "The third-party tooling, open-source packages, and interface dependencies." },
    { question: "What are the comparative advantages over alternative methods mentioned?", groundTruth: "The distinct differentiators, cost savings, and speed improvements highlighted." },
    { question: "What license, governance model, or distribution terms apply?", groundTruth: "The open-source or proprietary licensing terms governing use and modification." },
    { question: "What future work, planned milestones, or open research questions are stated?", groundTruth: "The immediate roadmap items and unresolved questions noted for future work." },
    { question: "What qualitative user feedback or ablation observations were gathered?", groundTruth: "The qualitative findings, survey ratings, and subjective evaluation results." },
    { question: "What deployment guidelines or implementation instructions are recommended?", groundTruth: "The step-by-step setup, configuration steps, and operational best practices." },
    { question: "What is the final overall conclusion and recommended takeaway?", groundTruth: "The overarching synthesis, primary contribution, and actionable summary." }
  ];
}
