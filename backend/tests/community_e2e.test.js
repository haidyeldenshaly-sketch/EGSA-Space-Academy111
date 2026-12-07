const http = require('http');
const assert = require('assert');
const { io: ioClient } = require('socket.io-client');
const mongoose = require('mongoose');
const app = require('../src/app');
const { initDatabases, closeDatabases, getStudentConn, getAdminConn } = require('../src/config/database');
const { initSocketIO } = require('../src/socket');
const { syncAllCommunities } = require('../src/modules/community/services/communitySyncService');
const {
  CohortCommunity,
  CommunityMembership,
  GroupMessage,
  GroupDiscussion,
  DiscussionComment,
  CommunityAnnouncement,
  CommunityResource,
  CommunityReport,
} = require('../src/modules/community/models');

const TEST_PORT = 5595;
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
  return json.data?.accessToken || json.data?.token || json.token;
}

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const client = ioClient(BASE_URL, {
      path: '/socket.io',
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', (err) => reject(err));
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (ack) => resolve(ack));
  });
}

async function runTests() {
  let httpServer;
  let io;
  const socketsToClose = [];
  let createdTestEnrollmentId = null;
  let createdTestAppId = null;
  const createdMsgIds = [];
  const createdDiscIds = [];
  const createdAnnIds = [];
  const createdResIds = [];
  const createdReportIds = [];

  try {
    console.log('=== Initializing Databases & Unified Test Server ===');
    await initDatabases();
    httpServer = http.createServer(app);
    io = initSocketIO(httpServer);
    await new Promise((res) => httpServer.listen(TEST_PORT, res));
    console.log(`Server listening on ${BASE_URL}`);

    // Authenticate all test actors
    const [tokStudentA, tokStudentB, tokStudentC, tokInstX, tokInstY, tokAdmin] = await Promise.all([
      loginPortal('/api/auth/login', 'demo.student@egsa.invalid', 'EgsaDemoStudent2026!'),
      loginPortal('/api/auth/login', 'nourhan.mansour@egsa-test.org', 'Nourhan#Space2026!'),
      loginPortal('/api/auth/login', 'sara.demo@egsa-academy.example', 'Password123!'),
      loginPortal('/api/v1/auth/login', 'demo.instructor@egsa.invalid', 'EgsaDemoInstructor2026!'),
      loginPortal('/api/v1/auth/login', 'ahmed.elgamal@egsa-test.org', 'DrAhmed#Inst2026!'),
      loginPortal('/admin-api/auth/login', 'superadmin@esa.dev', 'Password123!'),
    ]);
    console.log('[PASS] 1. Authenticated Student A, Student B, Student C, Instructor X, Instructor Y, Super Admin');

    // Locate Student B user & Cohort A (Cohort 2026 - Orbital Pass 1 -> 6ad68d5c553bc1845e03866e)
    const sConn = getStudentConn();
    const aConn = getAdminConn();
    const StudentUser = sConn.models.User;
    const StudentApp = sConn.models.Application;
    const StudentEnrollment = sConn.models.Enrollment;
    const studentBUser = await StudentUser.findOne({ email: 'nourhan.mansour@egsa-test.org' });
    const cohortAId = new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866e');
    const courseAId = new mongoose.Types.ObjectId('6ad68d5c553bc1845e03866b');

    // Temporarily enroll Student B in Cohort A so Student A + Student B share Cohort A
    const existingBEnr = await StudentEnrollment.findOne({ student: studentBUser._id, course: courseAId });
    if (!existingBEnr) {
      const appDoc = await StudentApp.create({
        student: studentBUser._id,
        course: courseAId,
        cohort: cohortAId,
        status: 'Confirmed',
        referenceNumber: `TEST-COMM-${Date.now()}`,
      });
      createdTestAppId = appDoc._id;
      const enrDoc = await StudentEnrollment.create({
        student: studentBUser._id,
        course: courseAId,
        cohort: cohortAId,
        application: appDoc._id,
        status: 'Active',
      });
      createdTestEnrollmentId = enrDoc._id;
    }

    // Sync Cohort Communities
    await syncAllCommunities({ force: true });

    const commARes = await fetch(`${BASE_URL}/api/community/my`, {
      headers: { Authorization: `Bearer ${tokStudentA}` },
    });
    const commAJson = await commARes.json();
    assert.strictEqual(commARes.status, 200);
    const cohortAComm = commAJson.data.find((c) => c.cohortName === 'Cohort 2026 - Orbital Pass 1');
    assert(cohortAComm, 'Student A must have Cohort 2026 - Orbital Pass 1 community');
    const commId = String(cohortAComm._id);
    console.log(`[PASS] 2. Auto-created Cohort A Community (${commId}) with Student Count=${cohortAComm.stats.studentCount}`);

    // Verify Student B & Instructor X also see Cohort A
    const commBList = await (await fetch(`${BASE_URL}/api/community/my`, {
      headers: { Authorization: `Bearer ${tokStudentB}` },
    })).json();
    assert(commBList.data.some((c) => String(c._id) === commId), 'Student B must see Cohort A community');

    const commInstXList = await (await fetch(`${BASE_URL}/api/community/my`, {
      headers: { Authorization: `Bearer ${tokInstX}` },
    })).json();
    assert(commInstXList.data.some((c) => String(c._id) === commId), 'Instructor X must see Cohort A community');

    // Verify Student C (Cohort B) and Instructor Y (Cohort B) do NOT see Cohort A
    const commCList = await (await fetch(`${BASE_URL}/api/community/my`, {
      headers: { Authorization: `Bearer ${tokStudentC}` },
    })).json();
    assert(!commCList.data.some((c) => String(c._id) === commId), 'Student C must NOT see Cohort A');

    const commInstYList = await (await fetch(`${BASE_URL}/api/community/my`, {
      headers: { Authorization: `Bearer ${tokInstY}` },
    })).json();
    assert(!commInstYList.data.some((c) => String(c._id) === commId), 'Instructor Y must NOT see Cohort A');
    console.log('[PASS] 3. Cross-cohort visibility & membership boundaries verified');

    // Unauthenticated access checks (REST + Socket.IO)
    const unauthRest = await fetch(`${BASE_URL}/api/community/${commId}/messages`);
    assert.strictEqual(unauthRest.status, 401);
    let unauthSocketRejected = false;
    try {
      const badSock = await connectSocket(null);
      badSock.close();
    } catch (_) {
      unauthSocketRejected = true;
    }
    assert(unauthSocketRejected, 'Unauthenticated Socket.IO connection must be rejected');
    console.log('[PASS] 4. Unauthenticated REST (401) and Socket.IO rejected');

    // Cross-cohort REST unauthorized checks
    const cReadA = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      headers: { Authorization: `Bearer ${tokStudentC}` },
    });
    assert.strictEqual(cReadA.status, 403);
    const cSendA = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentC}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Intruder message' }),
    });
    assert.strictEqual(cSendA.status, 403);
    const yReadA = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      headers: { Authorization: `Bearer ${tokInstY}` },
    });
    assert.strictEqual(yReadA.status, 403);
    console.log('[PASS] 5. Cross-cohort REST isolation (Student C & Instructor Y blocked with 403)');

    // Real-time Socket.IO tests
    const [sockA, sockB, sockInstX, sockC, sockY] = await Promise.all([
      connectSocket(tokStudentA),
      connectSocket(tokStudentB),
      connectSocket(tokInstX),
      connectSocket(tokStudentC),
      connectSocket(tokInstY),
    ]);
    socketsToClose.push(sockA, sockB, sockInstX, sockC, sockY);

    assert.strictEqual((await emitAck(sockA, 'community:join', { communityId: commId })).success, true);
    assert.strictEqual((await emitAck(sockB, 'community:join', { communityId: commId })).success, true);
    assert.strictEqual((await emitAck(sockInstX, 'community:join', { communityId: commId })).success, true);
    assert.strictEqual((await emitAck(sockC, 'community:join', { communityId: commId })).success, false);
    assert.strictEqual((await emitAck(sockY, 'community:join', { communityId: commId })).success, false);
    console.log('[PASS] 6. Socket.IO room authorization verified (A, B, X joined; C, Y rejected)');

    // Student A sends group message; verify Student B & Instructor X receive in real time, and Student C does NOT
    let cReceivedUnauthorized = false;
    sockC.on('community:message:new', () => { cReceivedUnauthorized = true; });

    const bMsgPromise = new Promise((res) => sockB.once('community:message:new', res));
    const xMsgPromise = new Promise((res) => sockInstX.once('community:message:new', res));

    const sendAckA = await emitAck(sockA, 'community:message:send', {
      communityId: commId,
      body: 'Hello Cohort A! Does anyone have notes on Telemetry Link Budget?',
    });
    assert.strictEqual(sendAckA.success, true);
    createdMsgIds.push(sendAckA.data._id);

    const [bEvt, xEvt] = await Promise.all([bMsgPromise, xMsgPromise]);
    assert.strictEqual(String(bEvt.message._id), String(sendAckA.data._id));
    assert.strictEqual(String(xEvt.message._id), String(sendAckA.data._id));
    assert.strictEqual(cReceivedUnauthorized, false);
    console.log('[PASS] 7. Real-time group chat: Student A -> Student B & Instructor X (Student C isolated)');

    // Instructor X replies to Student A's message; both students receive in real time
    const aReplyPromise = new Promise((res) => sockA.once('community:message:new', res));
    const bReplyPromise = new Promise((res) => sockB.once('community:message:new', res));

    const instReplyAck = await emitAck(sockInstX, 'community:message:send', {
      communityId: commId,
      body: 'Great question Kareem — please review Section 3 of the RF Link Budget slides.',
      replyToMessageId: sendAckA.data._id,
    });
    assert.strictEqual(instReplyAck.success, true);
    assert.strictEqual(String(instReplyAck.data.replyTo.messageId), String(sendAckA.data._id));
    createdMsgIds.push(instReplyAck.data._id);

    const [aRep, bRep] = await Promise.all([aReplyPromise, bReplyPromise]);
    assert.strictEqual(aRep.message.senderRole, 'instructor');
    assert.strictEqual(bRep.message.senderRole, 'instructor');
    console.log('[PASS] 8. Instructor reply received in real time by both Student A & Student B');

    // Persistence check after reload
    const persistedMsgs = await (await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      headers: { Authorization: `Bearer ${tokStudentB}` },
    })).json();
    assert(persistedMsgs.data.some((m) => String(m._id) === String(sendAckA.data._id)));
    assert(persistedMsgs.data.some((m) => String(m._id) === String(instReplyAck.data._id)));
    console.log('[PASS] 9. Messages persisted in MongoDB across refresh');

    // Announcements: Student blocked (403); Instructor succeeds & broadcasts
    const studentAnnAttempt = await fetch(`${BASE_URL}/api/community/${commId}/announcements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Fake Notice', body: 'Should be blocked' }),
    });
    assert.strictEqual(studentAnnAttempt.status, 403);

    const annEvtPromise = new Promise((res) => sockA.once('community:announcement:new', res));
    const instAnnRes = await fetch(`${BASE_URL}/api/community/${commId}/announcements`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokInstX}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Lab 5 Telemetry Session Moved to 14:00',
        body: 'Please arrive at Ground Station Lab 15 minutes early.',
        category: 'SCHEDULE',
        priority: 'URGENT',
      }),
    });
    assert.strictEqual(instAnnRes.status, 201);
    const instAnnJson = await instAnnRes.json();
    createdAnnIds.push(instAnnJson.data._id);
    await annEvtPromise;
    console.log('[PASS] 10. Announcements restricted to Instructor/Admin; real-time broadcast verified');

    // Discussions: Create, comment, block student pin/accept, instructor pin & accept answer
    const discCreate = await fetch(`${BASE_URL}/api/community/${commId}/discussions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'UHF Downlink Eb/N0 Calculation Question',
        topic: 'QUESTION',
        body: 'Should we include rain fade margin for 437 MHz?',
      }),
    });
    assert.strictEqual(discCreate.status, 201);
    const discJson = await discCreate.json();
    createdDiscIds.push(discJson.data._id);

    const cmtRes = await fetch(`${BASE_URL}/api/community/${commId}/discussions/${discJson.data._id}/comments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Rain fade is minimal below 1 GHz; atmospheric loss ~0.2 dB suffices.' }),
    });
    assert.strictEqual(cmtRes.status, 201);
    const cmtJson = await cmtRes.json();

    const studentPinAttempt = await fetch(`${BASE_URL}/api/community/${commId}/discussions/${discJson.data._id}/moderate`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokStudentA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPinned: true }),
    });
    assert.strictEqual(studentPinAttempt.status, 403);

    const instModDisc = await fetch(`${BASE_URL}/api/community/${commId}/discussions/${discJson.data._id}/moderate`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokInstX}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPinned: true, acceptedCommentId: cmtJson.data._id }),
    });
    assert.strictEqual(instModDisc.status, 200);
    const instModJson = await instModDisc.json();
    assert.strictEqual(instModJson.data.isPinned, true);
    assert.strictEqual(String(instModJson.data.acceptedCommentId), String(cmtJson.data._id));
    console.log('[PASS] 11. Discussions, replies, role guards, pinning & accepted answer verified');

    // Shared Resources: XSS URL rejection, Student pending -> Instructor approve, attachment upload
    const badUrlRes = await fetch(`${BASE_URL}/api/community/${commId}/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'XSS Test', resourceType: 'LINK', externalUrl: 'javascript:alert(1)' }),
    });
    assert.strictEqual(badUrlRes.status, 400);

    const studResCreate = await fetch(`${BASE_URL}/api/community/${commId}/resources`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentA}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'AMSAT Link Budget Sheet',
        description: 'Helpful student spreadsheet reference',
        resourceType: 'LINK',
        externalUrl: 'https://www.amsat.org/',
      }),
    });
    assert.strictEqual(studResCreate.status, 201);
    const studResJson = await studResCreate.json();
    assert.strictEqual(studResJson.data.approvalStatus, 'PENDING');
    createdResIds.push(studResJson.data._id);

    // Student B should NOT see PENDING resource yet
    const listBeforeApprove = await (await fetch(`${BASE_URL}/api/community/${commId}/resources`, {
      headers: { Authorization: `Bearer ${tokStudentB}` },
    })).json();
    assert(!listBeforeApprove.data.some((r) => String(r._id) === String(studResJson.data._id)));

    // Instructor approves resource -> Student B now sees it
    const approveRes = await fetch(`${BASE_URL}/api/community/${commId}/resources/${studResJson.data._id}/review`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokInstX}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    assert.strictEqual(approveRes.status, 200);

    const listAfterApprove = await (await fetch(`${BASE_URL}/api/community/${commId}/resources`, {
      headers: { Authorization: `Bearer ${tokStudentB}` },
    })).json();
    assert(listAfterApprove.data.some((r) => String(r._id) === String(studResJson.data._id)));
    console.log('[PASS] 12. Shared resources, XSS link blocking, and student-contribution approval verified');

    // File upload attachment test in chat + authorized download vs cross-cohort 403
    const formData = new FormData();
    formData.append('body', 'Attached telemetry specification PDF');
    const pdfBlob = new Blob(['%PDF-1.4\n%Test EGSA document'], { type: 'application/pdf' });
    formData.append('files', pdfBlob, 'telemetry_spec.pdf');

    const uploadMsgRes = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentA}` },
      body: formData,
    });
    assert.strictEqual(uploadMsgRes.status, 201);
    const uploadMsgJson = await uploadMsgRes.json();
    createdMsgIds.push(uploadMsgJson.data._id);
    const attId = uploadMsgJson.data.attachments[0].attachmentId;

    const dlAuthorized = await fetch(`${BASE_URL}/api/community/${commId}/files/${attId}`, {
      headers: { Authorization: `Bearer ${tokStudentB}` },
    });
    assert.strictEqual(dlAuthorized.status, 200);

    const dlCrossCohort = await fetch(`${BASE_URL}/api/community/${commId}/files/${attId}`, {
      headers: { Authorization: `Bearer ${tokStudentC}` },
    });
    assert.strictEqual(dlCrossCohort.status, 403);
    console.log('[PASS] 13. Secure file upload and membership-gated download verified');

    // Admin Reporting, Moderation, Access Override & Audit Log
    const repCreate = await fetch(`${BASE_URL}/api/community/${commId}/report`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokStudentB}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'MESSAGE',
        targetId: sendAckA.data._id,
        reason: 'Test moderation workflow',
      }),
    });
    assert.strictEqual(repCreate.status, 201);
    const repJson = await repCreate.json();
    createdReportIds.push(repJson.data._id);

    const adminOversight = await fetch(`${BASE_URL}/admin-api/community/admin/${commId}/oversight`, {
      headers: { Authorization: `Bearer ${tokAdmin}` },
    });
    assert.strictEqual(adminOversight.status, 200);

    const adminMod = await fetch(`${BASE_URL}/admin-api/community/admin/${commId}/moderate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetType: 'MESSAGE',
        targetId: sendAckA.data._id,
        action: 'REMOVE',
        reason: 'Moderation E2E check',
        reportId: repJson.data._id,
      }),
    });
    assert.strictEqual(adminMod.status, 200);

    // Grant & Reset explicit Instructor Y access override via Admin
    const grantY = await fetch(`${BASE_URL}/admin-api/community/admin/${commId}/access`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ahmed.elgamal@egsa-test.org',
        fullName: 'Dr. Ahmed Samir El-Gamal',
        memberRole: 'instructor',
        action: 'GRANT',
        reason: 'Guest lecturer authorization',
      }),
    });
    assert.strictEqual(grantY.status, 200);

    const yAllowedNow = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
      headers: { Authorization: `Bearer ${tokInstY}` },
    });
    assert.strictEqual(yAllowedNow.status, 200);

    const resetY = await fetch(`${BASE_URL}/admin-api/community/admin/${commId}/access`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokAdmin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ahmed.elgamal@egsa-test.org',
        memberRole: 'instructor',
        action: 'RESET_TO_AUTO',
        reason: 'Guest access ended',
      }),
    });
    assert.strictEqual(resetY.status, 200);
    await CommunityMembership.deleteOne({ community: commId, email: 'ahmed.elgamal@egsa-test.org' });

    const auditCount = await aConn.db.collection('auditlogs').countDocuments({
      action: { $in: ['COMMUNITY_CONTENT_MODERATED', 'COMMUNITY_ACCESS_GRANT', 'COMMUNITY_ACCESS_RESET_TO_AUTO'] },
    });
    assert(auditCount >= 3, 'Admin moderation and access actions must be recorded in AuditLog');
    console.log('[PASS] 14. Admin moderation, explicit instructor override & AuditLog recording verified');

    // Enrollment cancellation -> automatic community access revocation
    if (createdTestEnrollmentId) {
      await StudentEnrollment.updateOne({ _id: createdTestEnrollmentId }, { $set: { status: 'Cancelled' } });
      await syncAllCommunities({ force: true });

      const bRevokedRead = await fetch(`${BASE_URL}/api/community/${commId}/messages`, {
        headers: { Authorization: `Bearer ${tokStudentB}` },
      });
      assert.strictEqual(bRevokedRead.status, 403);
      console.log('[PASS] 15. Enrollment cancellation automatically revoked Student B community access (403)');
    }

    console.log('\nALL 15 END-TO-END COMMUNITY TESTS PASSED SUCCESSFULLY!');
  } finally {
    socketsToClose.forEach((s) => { try { s.close(); } catch (_) {} });

    // Clean up temporary test artifacts from databases
    try {
      const sConn = getStudentConn();
      if (createdTestEnrollmentId) await sConn.models.Enrollment.deleteOne({ _id: createdTestEnrollmentId });
      if (createdTestAppId) await sConn.models.Application.deleteOne({ _id: createdTestAppId });
      await CommunityMembership.deleteOne({ email: 'nourhan.mansour@egsa-test.org', sourceStatus: 'INELIGIBLE' });
      if (createdMsgIds.length) await GroupMessage.deleteMany({ _id: { $in: createdMsgIds } });
      if (createdDiscIds.length) {
        await DiscussionComment.deleteMany({ discussion: { $in: createdDiscIds } });
        await GroupDiscussion.deleteMany({ _id: { $in: createdDiscIds } });
      }
      if (createdAnnIds.length) await CommunityAnnouncement.deleteMany({ _id: { $in: createdAnnIds } });
      if (createdResIds.length) await CommunityResource.deleteMany({ _id: { $in: createdResIds } });
      if (createdReportIds.length) await CommunityReport.deleteMany({ _id: { $in: createdReportIds } });
      await syncAllCommunities({ force: true });
    } catch (_) {}

    if (io) { try { io.close(); } catch (_) {} }
    if (httpServer) { await new Promise((res) => httpServer.close(res)); }
    await closeDatabases();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
