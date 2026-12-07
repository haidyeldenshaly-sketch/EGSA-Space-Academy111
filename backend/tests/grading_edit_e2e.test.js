const http = require('http');
const assert = require('assert');
const mongoose = require('mongoose');
const app = require('../src/app');
const { initDatabases, closeDatabases, getStudentConn, getInstructorConn } = require('../src/config/database');
const { initSocketIO } = require('../src/socket');

const TEST_PORT = 5596;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function loginPortal(path, email, password) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email} on ${path}: ${res.status} ${JSON.stringify(json)}`);
  }
  return {
    token: json.data?.accessToken || json.data?.token || json.token,
    user: json.data?.user || json.user,
  };
}

async function apiReq(method, path, token, body = null) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function runTests() {
  let httpServer;
  let io;
  let createdInstAssessmentId = null;
  let createdInstSubId = null;
  let createdStudentAssessmentId = null;
  let createdStudentSubId = null;
  let studentUserId = null;

  try {
    console.log('=== Initializing Databases & Test Server ===');
    await initDatabases();
    httpServer = http.createServer(app);
    io = initSocketIO(httpServer);
    await new Promise((res) => httpServer.listen(TEST_PORT, res));
    console.log(`Test server listening on ${BASE_URL}`);

    // 1. Authenticate actors
    const [studA, instX, instY] = await Promise.all([
      loginPortal('/api/auth/login', 'demo.student@egsa.invalid', 'EgsaDemoStudent2026!'),
      loginPortal('/api/v1/auth/login', 'demo.instructor@egsa.invalid', 'EgsaDemoInstructor2026!'),
      loginPortal('/api/v1/auth/login', 'ahmed.elgamal@egsa-test.org', 'DrAhmed#Inst2026!'),
    ]);
    studentUserId = studA.user?._id || studA.user?.id;
    console.log('[PASS] 1. Authenticated assigned Instructor X, unassigned Instructor Y, and enrolled Student A');

    // 2. Locate a Cohort owned by Instructor X where Student A is enrolled
    const cohortsRes = await apiReq('GET', '/api/v1/instructor/cohorts', instX.token);
    assert.strictEqual(cohortsRes.status, 200);
    const ownedCohorts = cohortsRes.json.data || [];
    assert.ok(ownedCohorts.length > 0, 'Instructor X should own at least one cohort');

    let targetCohort = null;
    for (const c of ownedCohorts) {
      const studentsRes = await apiReq('GET', `/api/v1/instructor/cohorts/${c._id}/students`, instX.token);
      const roster = studentsRes.json.data || [];
      const match = roster.find((e) => e.student?.email === 'demo.student@egsa.invalid' || String(e.student?.externalStudentId) === String(studentUserId));
      if (match) {
        targetCohort = c;
        break;
      }
    }
    assert.ok(targetCohort, 'Could not find shared cohort between Instructor X and Student A');
    console.log(`[PASS] 2. Resolved shared cohort "${targetCohort.name}" (${targetCohort._id})`);

    // 3. Create & publish temporary test assessment in Instructor Portal
    const createAsmRes = await apiReq('POST', '/api/v1/instructor/assessments', instX.token, {
      cohortId: String(targetCohort._id),
      title: `Edit Evaluation E2E Test ${Date.now()}`,
      description: 'Automated test assignment for editable evaluation workflow.',
      instructions: 'Submit short text answer.',
      gradingConfig: { maxScore: 100 },
    });
    assert.strictEqual(createAsmRes.status, 201, `Create assessment failed: ${JSON.stringify(createAsmRes.json)}`);
    createdInstAssessmentId = createAsmRes.json.data._id;

    const pubAsmRes = await apiReq('POST', `/api/v1/instructor/assessments/${createdInstAssessmentId}/publish`, instX.token);
    assert.strictEqual(pubAsmRes.status, 200);

    // Find corresponding synced assessment in Student DB
    const sConn = getStudentConn();
    const StudAssessment = sConn.models.Assessment;
    const syncedStudAsm = await StudAssessment.findOne({ externalAssessmentId: String(createdInstAssessmentId) }).lean();
    assert.ok(syncedStudAsm, 'Synced student assessment should exist');
    createdStudentAssessmentId = syncedStudAsm._id;

    // Ensure submissionType allows text in student DB for clean submission
    await StudAssessment.updateOne({ _id: createdStudentAssessmentId }, { $set: { submissionType: 'both' } });

    // 4. Student A submits assignment
    const submitRes = await apiReq('POST', `/api/assessments/${createdStudentAssessmentId}/submit`, studA.token, {
      textAnswer: 'Initial orbital mechanics solution from Student A.',
    });
    assert.strictEqual(submitRes.status, 201, `Student submit failed: ${JSON.stringify(submitRes.json)}`);
    createdStudentSubId = submitRes.json.data?._id;

    const subListRes = await apiReq('GET', `/api/v1/instructor/assessments/${createdInstAssessmentId}/submissions`, instX.token);
    assert.strictEqual(subListRes.status, 200);
    assert.strictEqual(subListRes.json.data.length, 1);
    createdInstSubId = subListRes.json.data[0]._id;
    console.log(`[PASS] 3. Student submitted work; Instructor submission created (${createdInstSubId})`);

    // 5. Initial Evaluation (Draft / Saved, not yet published)
    const grade1Res = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, instX.token, {
      score: 78,
      feedback: 'Initial feedback: good structure.',
      strengths: 'Clear equations',
      improvements: 'Show step-by-step derivation',
      notes: 'Internal note v1',
    });
    assert.strictEqual(grade1Res.status, 200, `Initial grade failed: ${JSON.stringify(grade1Res.json)}`);
    const resultId1 = String(grade1Res.json.data._id);
    assert.strictEqual(grade1Res.json.data.score, 78);
    assert.strictEqual(grade1Res.json.data.status, 'evaluated');
    assert.strictEqual(grade1Res.json.data.evaluationHistory.length, 1);
    assert.strictEqual(grade1Res.json.data.evaluationHistory[0].action, 'Evaluated');

    // Verify Student A does NOT see unpublished draft result
    const studViewBeforePub = await apiReq('GET', `/api/assessments/${createdStudentAssessmentId}`, studA.token);
    assert.strictEqual(studViewBeforePub.status, 200);
    assert.strictEqual(studViewBeforePub.json.data.result, null);
    console.log('[PASS] 4. Initial evaluation saved (score=78), history recorded, hidden until published');

    // 6. Edit Evaluation BEFORE publishing
    const grade2Res = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, instX.token, {
      score: 82,
      feedback: 'Updated pre-publish feedback.',
      strengths: 'Clear equations & units',
      improvements: 'Check final rounding',
      notes: 'Internal note v1.1',
      reason: 'Adjusted rubric partial credit before publish',
    });
    assert.strictEqual(grade2Res.status, 200);
    assert.strictEqual(String(grade2Res.json.data._id), resultId1, 'Must update existing AssessmentResult, not create duplicate');
    assert.strictEqual(grade2Res.json.data.score, 82);
    assert.strictEqual(grade2Res.json.data.evaluationHistory.length, 2);
    assert.strictEqual(grade2Res.json.data.evaluationHistory[1].previousScore, 78);
    assert.strictEqual(grade2Res.json.data.evaluationHistory[1].newScore, 82);
    console.log('[PASS] 5. Pre-publish evaluation edited in place with structured history');

    // 7. Publish Evaluation Result
    const pubRes = await apiReq('POST', `/api/v1/instructor/submissions/${createdInstSubId}/publish-result`, instX.token);
    assert.strictEqual(pubRes.status, 200);
    assert.strictEqual(pubRes.json.data.status, 'published');

    const studViewAfterPub = await apiReq('GET', `/api/assessments/${createdStudentAssessmentId}`, studA.token);
    assert.strictEqual(studViewAfterPub.status, 200);
    assert.strictEqual(studViewAfterPub.json.data.result?.score, 82);
    assert.strictEqual(studViewAfterPub.json.data.result?.feedback, 'Updated pre-publish feedback.');
    assert.strictEqual(studViewAfterPub.json.data.result?.auditTrail, undefined, 'auditTrail must NOT be exposed to student');
    assert.strictEqual(studViewAfterPub.json.data.result?.instructorNote, undefined, 'instructorNote must NOT be exposed to student');
    console.log('[PASS] 6. Result published and visible to student (82, auditTrail hidden)');

    // 8. Edit Evaluation AFTER publishing (CRITICAL REQUIREMENT!)
    const grade3Res = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, instX.token, {
      score: 94,
      feedback: 'Edited after publication: verified step-by-step calculation.',
      strengths: 'Accurate orbital transfer math',
      improvements: 'None',
      notes: 'Internal note v2: student demonstrated full solution in review.',
      reason: 'Re-evaluated calculation breakdown',
    });
    assert.strictEqual(grade3Res.status, 200, `Post-publish edit must succeed! Got ${grade3Res.status}: ${JSON.stringify(grade3Res.json)}`);
    assert.strictEqual(String(grade3Res.json.data._id), resultId1, 'Same AssessmentResult document ID must be preserved');
    assert.strictEqual(grade3Res.json.data.status, 'published', 'Edited published evaluation must remain published');
    assert.strictEqual(grade3Res.json.data.score, 94);
    assert.strictEqual(grade3Res.json.data.notes, 'Internal note v2: student demonstrated full solution in review.');
    assert.strictEqual(grade3Res.json.data.evaluationHistory.length, 4);
    const lastHist = grade3Res.json.data.evaluationHistory[3];
    assert.strictEqual(lastHist.action, 'Updated');
    assert.strictEqual(lastHist.previousScore, 82);
    assert.strictEqual(lastHist.newScore, 94);
    assert.strictEqual(lastHist.previousFeedback, 'Updated pre-publish feedback.');
    assert.strictEqual(lastHist.newFeedback, 'Edited after publication: verified step-by-step calculation.');
    assert.strictEqual(lastHist.reason, 'Re-evaluated calculation breakdown');

    // Confirm NO duplicate AssessmentResult records in Instructor DB
    const iConn = getInstructorConn();
    const instResultsCount = await iConn.models.AssessmentResult.countDocuments({ submission: createdInstSubId });
    assert.strictEqual(instResultsCount, 1, 'Expected exactly 1 AssessmentResult in Instructor DB');

    // Confirm Student Portal sees updated grade/feedback and STILL does not expose auditTrail / instructorNote
    const studViewAfterEdit = await apiReq('GET', `/api/assessments/${createdStudentAssessmentId}`, studA.token);
    assert.strictEqual(studViewAfterEdit.status, 200);
    assert.strictEqual(studViewAfterEdit.json.data.result?.score, 94);
    assert.strictEqual(studViewAfterEdit.json.data.result?.feedback, 'Edited after publication: verified step-by-step calculation.');
    assert.strictEqual(studViewAfterEdit.json.data.result?.auditTrail, undefined);
    assert.strictEqual(studViewAfterEdit.json.data.result?.instructorNote, undefined);

    const studMyRes = await apiReq('GET', '/api/assessments/my', studA.token);
    const studMyItem = (studMyRes.json.data?.assessments || []).find((a) => String(a._id) === String(createdStudentAssessmentId));
    assert.ok(studMyItem, 'Updated assessment should appear in student /my list');
    assert.strictEqual(studMyItem.score, 94);
    assert.strictEqual(studMyItem.feedback, 'Edited after publication: verified step-by-step calculation.');
    assert.strictEqual(studMyItem.auditTrail, undefined);

    // Confirm Student DB AssessmentResult preserved full auditTrail & updated once (no duplicates)
    const studResults = await sConn.models.AssessmentResult.find({ assessment: createdStudentAssessmentId, student: studentUserId }).lean();
    assert.strictEqual(studResults.length, 1, 'Expected exactly 1 AssessmentResult in Student DB');
    assert.ok(studResults[0].auditTrail.length >= 3, 'Expected multi-step auditTrail preserved in Student DB');
    console.log('[PASS] 7. Post-publish evaluation edited, single record preserved, history & Student Portal updated');

    // 9. Backend Authorization & Validation Enforcement
    const unauthInstGrade = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, instY.token, {
      score: 10,
      feedback: 'Unauthorized attempt',
    });
    assert.ok([403, 404].includes(unauthInstGrade.status), `Unassigned instructor must be blocked, got ${unauthInstGrade.status}`);

    const studGradeAttempt = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, studA.token, {
      score: 100,
      feedback: 'Self grade attempt',
    });
    assert.ok([401, 403].includes(studGradeAttempt.status), `Student must be blocked from grading endpoint, got ${studGradeAttempt.status}`);

    const secondaryUnassignedAttempt = await apiReq('POST', `/api/assessments/${createdStudentAssessmentId}/students/${studentUserId}/evaluate`, instY.token, {
      score: 50,
      feedback: 'Unauthorized secondary endpoint attempt',
    });
    assert.ok([401, 403].includes(secondaryUnassignedAttempt.status), `Expected 401/403 on unassigned secondary endpoint, got ${secondaryUnassignedAttempt.status}`);

    const overMaxAttempt = await apiReq('PUT', `/api/v1/instructor/submissions/${createdInstSubId}/grade`, instX.token, {
      score: 150,
      feedback: 'Over max score',
    });
    assert.strictEqual(overMaxAttempt.status, 422, `Expected 422 for score > maxScore, got ${overMaxAttempt.status}`);
    console.log('[PASS] 8. Backend authorization (unassigned instructor / student blocked) & score bounds enforced');

    console.log('\nALL EDITABLE EVALUATION E2E TESTS PASSED SUCCESSFULLY!');
  } finally {
    try {
      const sConn = getStudentConn();
      const iConn = getInstructorConn();
      if (createdInstSubId) {
        await iConn.models.AssessmentResult.deleteMany({ submission: createdInstSubId });
        await iConn.models.AssessmentSubmission.deleteMany({ _id: createdInstSubId });
        await iConn.models.ActivityLog.deleteMany({ entityId: new mongoose.Types.ObjectId(createdInstSubId) });
      }
      if (createdInstAssessmentId) {
        await iConn.models.Assessment.deleteMany({ _id: createdInstAssessmentId });
        await iConn.models.ActivityLog.deleteMany({ entityId: new mongoose.Types.ObjectId(createdInstAssessmentId) });
      }
      if (createdStudentAssessmentId) {
        await sConn.models.AssessmentResult.deleteMany({ assessment: createdStudentAssessmentId });
        await sConn.models.StudentSubmission.deleteMany({ _id: createdStudentSubId });
        await sConn.models.Assessment.deleteMany({ _id: createdStudentAssessmentId });
        await sConn.models.Notification.deleteMany({ title: /Edit Evaluation E2E Test/ });
      }
    } catch (cleanErr) {
      console.warn('Cleanup warning:', cleanErr.message);
    }
    if (io) io.close();
    if (httpServer) await new Promise((res) => httpServer.close(res));
    await closeDatabases();
  }
}

runTests().catch((err) => {
  console.error('\n[FAIL] Test suite failed:', err);
  process.exit(1);
});
