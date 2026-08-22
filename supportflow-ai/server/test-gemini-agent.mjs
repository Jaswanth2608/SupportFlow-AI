/**
 * Runtime test script for Gemini Agentic Agent
 * Tests all 5 scenarios with real Gemini API calls
 * 
 * Usage: node test-gemini-agent.mjs
 * Requires: server running on localhost:3001, GEMINI_API_KEY configured
 */

import 'dotenv/config';

const BASE = 'http://localhost:3001';

const TEST_TICKETS = [
  {
    name: 'Test 1: Refund Request',
    subject: 'I want the refund',
    description: 'I want the refund for my subscription. I was charged and I want my money back.',
    category: 'billing',
    expectedIntent: 'refund',
    expectedDecision: 'REFUND',
  },
  {
    name: 'Test 2: Duplicate Charge',
    subject: 'I was charged twice for my subscription',
    description: 'I was charged twice for my monthly subscription this billing cycle. Both charges appeared on my credit card statement on the same date for the same amount.',
    category: 'billing',
    expectedIntent: 'duplicate_charge',
    expectedDecision: 'REFUND',
  },
  {
    name: 'Test 3: Password Reset',
    subject: 'I forgot my password and cannot login',
    description: 'I forgot my password and cannot login to my account. I need to reset it urgently.',
    category: 'account',
    expectedIntent: 'account/password',
    expectedDecision: 'PASSWORD_RESET',
  },
  {
    name: 'Test 4: Payment Failure',
    subject: 'My card keeps getting declined',
    description: 'My card keeps getting declined when I try to pay for my subscription. I have tried multiple cards and they all fail.',
    category: 'billing',
    expectedIntent: 'payment_failure',
    expectedDecision: 'UPDATE_PAYMENT',
  },
  {
    name: 'Test 5: Ambiguous Ticket',
    subject: 'Something is wrong with my account',
    description: 'I cannot access certain features that I used to be able to access. I am not sure what changed.',
    category: 'general',
    expectedIntent: 'ambiguous (should use tools to investigate)',
    expectedDecision: 'Any valid decision after investigation',
  },
];

async function createTicket(test) {
  const res = await fetch(`${BASE}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subject: test.subject,
      description: test.description,
      category: test.category,
      priority: 'medium',
      customer_id: `test-customer-${Date.now()}`,
      customer_name: 'Test Customer',
      customer_email: 'test@example.com',
    }),
  });
  const data = await res.json();
  return data;
}

async function analyzeTicket(ticketId) {
  const res = await fetch(`${BASE}/api/tickets/${ticketId}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await res.json();
  return data;
}

async function runTests() {
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║  Gemini Agentic Agent - Runtime Test Suite          ║');
  console.log('╚══════════════════════════════════════════════════════╝\n');

  const results = [];

  for (const test of TEST_TICKETS) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`▶ ${test.name}`);
    console.log(`  Subject: "${test.subject}"`);
    console.log(`${'='.repeat(60)}`);

    try {
      // Step 1: Create ticket
      console.log('\n  [1] Creating ticket...');
      const ticket = await createTicket(test);
      if (!ticket.id) {
        console.log('  ❌ Failed to create ticket:', JSON.stringify(ticket));
        results.push({ ...test, status: 'FAILED', error: 'Ticket creation failed' });
        continue;
      }
      console.log(`  ✅ Ticket created: ${ticket.id}`);

      // Step 2: Run Gemini analysis
      console.log('\n  [2] Running Gemini agent analysis...');
      const startTime = Date.now();
      const analysis = await analyzeTicket(ticket.id);
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`  ✅ Analysis completed in ${elapsed}s`);

      // Step 3: Check if Gemini was used
      if (analysis.error) {
        console.log(`  ⚠️  Analysis returned error: ${analysis.error}`);
        console.log(`  Message: ${analysis.message}`);
        if (analysis.analysis?.decision) {
          console.log(`  Decision from error state: ${JSON.stringify(analysis.analysis.decision)}`);
        }
        results.push({ ...test, status: 'GEMINI_ERROR', error: analysis.message, analysis: analysis.analysis });
        continue;
      }

      const a = analysis.analysis;
      if (!a) {
        console.log('  ❌ No analysis in response');
        results.push({ ...test, status: 'NO_ANALYSIS' });
        continue;
      }

      // Step 4: Report Gemini metadata
      if (a.gemini) {
        console.log('\n  [3] Gemini Agent Metadata:');
        console.log(`      Model: gemini-3.7-flash`);
        console.log(`      Tools used: ${a.gemini.toolsUsed.join(', ')}`);
        console.log(`      Agent state: ${a.gemini.agentState}`);
        console.log(`      Detected intent: ${a.gemini.intent}`);
        console.log(`      Decision: ${a.gemini.decision}`);
      } else {
        console.log('\n  [3] ⚠️  No Gemini metadata — may have used rule-based fallback');
      }

      // Step 5: Report analysis results
      console.log('\n  [4] Analysis Results:');
      console.log(`      Summary: ${a.summary?.slice(0, 100)}`);
      console.log(`      Category: ${a.detectedCategory} (confidence: ${Math.round((a.categoryConfidence || 0) * 100)}%)`);
      console.log(`      Priority: ${a.detectedPriority} (confidence: ${Math.round((a.priorityConfidence || 0) * 100)}%)`);
      console.log(`      Sentiment: ${a.sentiment?.label} (score: ${a.sentiment?.score})`);
      console.log(`      Keywords: ${a.keywords?.join(', ')}`);
      console.log(`      Overall confidence: ${Math.round((a.overallConfidence || 0) * 100)}%`);

      // Step 6: Report decision
      console.log('\n  [5] Decision:');
      console.log(`      Resolution: ${a.resolution}`);
      console.log(`      Suggested response: ${a.suggestedResponse?.slice(0, 100)}...`);
      console.log(`      Escalation required: ${a.shouldEscalate}`);
      if (a.escalationReasons?.length > 0) {
        console.log(`      Escalation reasons: ${a.escalationReasons.join('; ')}`);
      }
      console.log(`      Reasoning: ${a.reasoning?.slice(0, 150)}...`);

      // Step 7: Report knowledge & history
      console.log('\n  [6] Evidence:');
      console.log(`      Knowledge articles found: ${a.knowledge?.totalResults || 0}`);
      if (a.knowledge?.documents?.length > 0) {
        for (const doc of a.knowledge.documents.slice(0, 3)) {
          console.log(`        - ${doc.title} (relevance: ${Math.round(doc.relevanceScore * 100)}%)`);
        }
      }
      console.log(`      Similar tickets found: ${a.history?.totalResults || 0}`);
      if (a.history?.similarTickets?.length > 0) {
        for (const t of a.history.similarTickets.slice(0, 3)) {
          console.log(`        - ${t.subject} (${t.status}, similarity: ${Math.round(t.similarity * 100)}%)`);
        }
      }

      // Step 8: Validate
      console.log('\n  [7] Validation:');
      const hasGeminiMeta = !!a.gemini;
      const hasTools = a.gemini?.toolsUsed?.length > 0;
      const hasResolution = !!a.resolution && a.resolution.length > 5;
      const hasResponse = !!a.suggestedResponse && a.suggestedResponse.length > 10;
      const hasCategory = !!a.detectedCategory;
      const hasKeywords = a.keywords?.length > 0;

      console.log(`      Gemini metadata present: ${hasGeminiMeta ? '✅' : '❌'}`);
      console.log(`      Tools were called: ${hasTools ? '✅' : '❌'}`);
      console.log(`      Resolution generated: ${hasResolution ? '✅' : '❌'}`);
      console.log(`      Suggested response generated: ${hasResponse ? '✅' : '❌'}`);
      console.log(`      Category detected: ${hasCategory ? '✅' : '❌'}`);
      console.log(`      Keywords extracted: ${hasKeywords ? '✅' : '❌'}`);

      const passed = hasGeminiMeta && hasTools && hasResolution && hasResponse && hasCategory;
      console.log(`\n  ${passed ? '✅ PASSED' : '⚠️  PARTIAL'}`);

      results.push({
        ...test,
        status: passed ? 'PASSED' : 'PARTIAL',
        gemini: a.gemini,
        category: a.detectedCategory,
        decision: a.gemini?.decision || a.recommendedAction,
        resolution: a.resolution,
        toolsUsed: a.gemini?.toolsUsed || [],
        knowledgeFound: a.knowledge?.totalResults || 0,
        similarFound: a.history?.totalResults || 0,
      });

    } catch (err) {
      console.log(`  ❌ ERROR: ${err.message}`);
      results.push({ ...test, status: 'ERROR', error: err.message });
    }
  }

  // Summary
  console.log('\n\n' + '═'.repeat(60));
  console.log('SUMMARY');
  console.log('═'.repeat(60));
  
  const passed = results.filter((r) => r.status === 'PASSED').length;
  const partial = results.filter((r) => r.status === 'PARTIAL').length;
  const failed = results.filter((r) => !['PASSED', 'PARTIAL'].includes(r.status)).length;

  console.log(`\nTotal tests: ${results.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Partial: ${partial}`);
  console.log(`Failed: ${failed}`);

  console.log('\nDetailed Results:');
  for (const r of results) {
    const icon = r.status === 'PASSED' ? '✅' : r.status === 'PARTIAL' ? '⚠️' : '❌';
    console.log(`\n  ${icon} ${r.name}`);
    console.log(`     Status: ${r.status}`);
    if (r.gemini) {
      console.log(`     Tools: ${r.toolsUsed?.join(', ') || 'none'}`);
      console.log(`     Intent: ${r.gemini?.intent}`);
      console.log(`     Decision: ${r.decision}`);
    }
    if (r.error) console.log(`     Error: ${r.error}`);
  }

  console.log('\n' + '═'.repeat(60));
}

runTests().catch(console.error);
