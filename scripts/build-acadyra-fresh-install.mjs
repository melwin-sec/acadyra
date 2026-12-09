import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const sourcePath = resolve(root, "data", "academic-sources", "db01-native", "catalogue_enriched.json");
const candidatePath = resolve(root, "data", "academic-sources", "db01-native", "native_candidate.json");
const verificationPath = resolve(root, "data", "academic-sources", "db01-native", "validation.json");
const pdfPath = resolve(root, "data", "academic-sources", "cse.pdf");
const outputPath = resolve(root, "ACADYRA_FRESH_INSTALL.sql");
const namespace = Buffer.from("578a260bcd354c78a83766d229e40e0c", "hex");
const expectedSemesterCounts = [9, 10, 9, 18, 15, 16, 21, 9];
const unresolvedCourseConflicts = new Map([
  ["GAEST305", "Semester table title conflicts with the ESC summary on printed page 10."],
  ["GAEST605", "Semester table title conflicts with the ESC summary on printed page 10."],
]);
const resolvedTranscriptionConflicts = {
  PECST528: "Printed page 5 elective basket confirms the code and title.",
  PECST753: "Printed page 7 elective basket confirms the code and title.",
  PECST756: "Printed page 7 elective basket confirms the code and title.",
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sql(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function jsonSql(value) {
  return `${sql(JSON.stringify(value))}::jsonb`;
}

function uuidV5(name) {
  const hash = createHash("sha1").update(namespace).update(name, "utf8").digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function subjectTypeFromLtpr(row) {
  assert(Array.isArray(row.ltpr) && row.ltpr.length === 4, `Missing L-T-P-R evidence for ${row.code}`);
  const [lecture, tutorial, practical, project] = row.ltpr;
  assert([lecture, tutorial, practical, project].every((value) => value === null || Number.isInteger(value) && value >= 0), `Invalid L-T-P-R evidence for ${row.code}`);
  const hasTheory = lecture > 0 || tutorial > 0;
  const hasPracticalOrProject = practical > 0 || project > 0;
  assert(hasTheory || hasPracticalOrProject, `Course type cannot be derived from L-T-P-R for ${row.code}`);
  if (hasTheory && hasPracticalOrProject) return "combined";
  return hasTheory ? "theory" : "practical";
}

function sourceStatus(row) {
  return unresolvedCourseConflicts.has(row.code) ? "conflict_review_required" : "source_verified";
}

function creditDetails(row) {
  if (row.code === "PECST749") {
    return { credits: null, creditValueKind: "unavailable" };
  }
  if (Array.isArray(row.credits_as_printed_or_explained)) {
    assert(
      JSON.stringify(row.credits_as_printed_or_explained) === JSON.stringify([3, 5]),
      `Unexpected conditional credits for ${row.code}`,
    );
    return { credits: 3, creditValueKind: "conditional" };
  }
  if (Number.isFinite(row.credits_as_printed_or_explained)) {
    return { credits: row.credits_as_printed_or_explained, creditValueKind: "fixed" };
  }
  return { credits: null, creditValueKind: "unavailable" };
}

function validateCatalogue(data, candidate, verification, pdfHash) {
  assert(data.scheme === 2024 && data.branch_code === "CS", "Only the KTU 2024 CSE source is supported");
  assert(data.status === "review_only_not_published", "Catalogue must remain review-only");
  assert(data.source?.sha256 && /^[0-9a-f]{64}$/.test(data.source.sha256), "Catalogue source SHA-256 is missing");
  assert(verification.source_sha256 === data.source.sha256, "Verification evidence does not match the pinned PDF hash");
  assert(verification.source_hash_matched === true, "The original curriculum PDF hash has not been verified");
  assert(verification.source_code_page_checks === 132 && verification.source_title_page_checks === 132, "Expected 132 PDF code/title checks");
  assert(verification.source_pdf_pages === 12, "Expected the 12-page pinned curriculum PDF");
  assert(verification.source_rows === 132 && verification.choice_groups === 26, "Verification evidence has an unexpected source inventory");
  assert(data.course_rows.length === 132, "Expected 132 source course rows");
  assert(data.choice_groups.length === 26, "Expected 26 source choice groups");
  assert(JSON.stringify(candidate.choice_groups) === JSON.stringify(data.choice_groups), "Native choice groups differ from source metadata");
  assert(candidate.status === "inactive_draft", "Native catalogue candidate must remain inactive");
  assert(candidate.runtime_rows.length === 107, "Expected 107 attendance-oriented native mappings");
  assert(candidate.excluded.length === 25, "Expected 25 source mappings outside attendance curriculum");
  assert(verification.runtime_unique_subjects === 101, "Expected 101 unique attendance subjects");
  assert(verification.runtime_mappings === 107 && verification.excluded_mappings === 25, "Verification evidence has an unexpected runtime inventory");
  if (pdfHash !== null) {
    assert(pdfHash === data.source.sha256, "The local source PDF does not match the catalogue's pinned SHA-256");
  }

  const groupKeys = new Set(
    data.choice_groups.map((group) => `${group.semester}:${group.id}`),
  );
  const sourceRows = new Map();
  for (const row of data.course_rows) {
    assert(Number.isInteger(row.semester) && row.semester >= 1 && row.semester <= 8, "Invalid course semester");
    assert(/^[A-Z][A-Z0-9]{2,9}$/.test(row.code), `Invalid source course code: ${row.code}`);
    assert(row.title.trim().length > 0, `Empty course title: ${row.code}`);
    assert(row.source_pdf_page >= 1 && row.source_pdf_page <= 12, `Invalid source page: ${row.code}`);
    if (row.choice_group !== null) {
      assert(groupKeys.has(`${row.semester}:${row.choice_group}`), `Missing choice group ${row.choice_group}`);
    }
    const key = `${row.semester}:${row.code}`;
    assert(!sourceRows.has(key), `Duplicate semester/course row: ${key}`);
    sourceRows.set(key, row);
  }
  const candidateKeys = new Set();
  const excludedKeys = new Set();
  const allocationCounts = new Map();
  for (const row of candidate.runtime_rows) {
    const key = `${row.semester}:${row.code}`;
    const sourceRow = sourceRows.get(key);
    const choiceGroup = sourceRow?.choice_group === null
      ? null
      : data.choice_groups.find((group) => group.semester === row.semester && group.id === sourceRow?.choice_group);
    assert(sourceRow, `Native candidate row is not in the source catalogue: ${key}`);
    assert(
      sourceRow.choice_group === null
        ? row.allocation === "fixed"
        : choiceGroup?.rule === "choose_one_each_semester_no_repeat"
          ? row.allocation === "rotational"
          : /^PE[1-6]$/.test(sourceRow.choice_group)
            ? row.allocation === "elective"
            : false,
      `Attendance allocation does not match source choice rules: ${key}`,
    );
    assert(row.name === sourceRow.title, `Native candidate title differs from source: ${key}`);
    assert(row.type === subjectTypeFromLtpr(sourceRow), `Unsupported course classification for ${key}`);
    assert(["theory", "practical", "combined"].includes(row.type), `Invalid attendance subject type: ${key}`);
    assert(row.min === 1 && row.max === 1, `Invalid native selection cardinality: ${key}`);
    allocationCounts.set(row.allocation, (allocationCounts.get(row.allocation) ?? 0) + 1);
    if (sourceRow.choice_group === "PE6") {
      assert(row.allocation === "elective" && row.slot === "PE6", "PE6 must use its internal selection key until the source slot discrepancy is resolved");
    }
    assert(!candidateKeys.has(key), `Duplicate native candidate row: ${key}`);
    candidateKeys.add(key);
  }
  for (const row of candidate.excluded) {
    const key = `${row.semester}:${row.code}`;
    assert(sourceRows.has(key), `Excluded mapping is not in the source catalogue: ${key}`);
    assert(!candidateKeys.has(key) && !excludedKeys.has(key), `Duplicate or overlapping exclusion: ${key}`);
    assert(sourceRows.get(key).kind === row.reason, `Exclusion reason differs from source kind: ${key}`);
    excludedKeys.add(key);
  }
  assert(candidateKeys.size + excludedKeys.size === sourceRows.size, "Native candidate does not account for all source rows");
  assert(
    JSON.stringify(Object.fromEntries([...allocationCounts].sort(([a], [b]) => a.localeCompare(b))))
      === JSON.stringify({ elective: 58, fixed: 37, rotational: 12 }),
    "Unexpected native allocation inventory",
  );
  const exclusionCounts = candidate.excluded.reduce((counts, row) => {
    counts[row.reason] = (counts[row.reason] ?? 0) + 1;
    return counts;
  }, {});
  assert(
    JSON.stringify(Object.fromEntries(Object.entries(exclusionCounts).sort(([a], [b]) => a.localeCompare(b))))
      === JSON.stringify({ delivery_variant: 2, mooc: 3, outbound_open_elective: 15, project_path: 5 }),
    "Unexpected provenance-only mapping inventory",
  );
  const semesterCounts = Array.from({ length: 8 }, (_, index) =>
    candidate.runtime_rows.filter((row) => row.semester === index + 1).length,
  );
  assert(JSON.stringify(expectedSemesterCounts) === JSON.stringify(semesterCounts), "Native semester row counts do not match reviewed mappings");
  assert(JSON.stringify(Object.values(verification.by_semester)) === JSON.stringify(semesterCounts), "Verification evidence has different semester row counts");
  for (const [allocation, count] of allocationCounts) {
    assert(verification.runtime_allocations?.[allocation] === count, `Verification allocation count differs for ${allocation}`);
  }
  for (const [reason, count] of Object.entries(exclusionCounts)) {
    assert(verification.excluded_reasons?.[reason] === count, `Verification exclusion count differs for ${reason}`);
  }

  const subjects = new Map();
  for (const row of candidate.runtime_rows) {
    const existing = subjects.get(row.code);
    const current = { title: row.name, type: row.type };
    assert(!existing || (existing.title === current.title && existing.type === current.type), `Conflicting shared subject ${row.code}`);
    subjects.set(row.code, current);
  }
  assert(subjects.size === 101, "Expected 101 distinct native subjects");
  const subjectTypeCounts = [...subjects.values()].reduce((counts, subject) => {
    counts[subject.type] = (counts[subject.type] ?? 0) + 1;
    return counts;
  }, {});
  assert(
    JSON.stringify(Object.fromEntries(Object.entries(subjectTypeCounts).sort(([a], [b]) => a.localeCompare(b))))
      === JSON.stringify({ combined: 11, practical: 11, theory: 79 }),
    "Unexpected source-derived subject type inventory",
  );
  for (const [type, count] of Object.entries(subjectTypeCounts)) {
    assert(verification.runtime_subject_types?.[type] === count, `Verification subject type count differs for ${type}`);
  }
  return { sourceRows, subjects };
}

function buildCatalogueSeed(data, candidate, sourceRows, subjects, sourceVerification) {
  const branchId = uuidV5("branch:CSE");
  const runtimeRows = candidate.runtime_rows;
  const excludedRows = candidate.excluded;
  const inputConflictCodes = new Set(
    data.course_rows.filter((row) => row.source_status === "conflict_review_required").map((row) => row.code),
  );
  assert(inputConflictCodes.size === 5, "Expected five source-stage title conflicts before PDF review");
  assert(
    [...inputConflictCodes].every((code) => resolvedTranscriptionConflicts[code] || unresolvedCourseConflicts.has(code))
      && Object.keys(resolvedTranscriptionConflicts).every((code) => inputConflictCodes.has(code)),
    "PDF conflict resolutions do not account for exactly the five source-stage title conflicts",
  );
  const metadata = {
    scheme: data.scheme,
    programme: data.programme,
    source_branch_code: data.branch_code,
    source_group: data.group,
    source_verification: sourceVerification,
    source: data.source,
    source_row_count: data.course_rows.length,
    source_rows: data.course_rows.map((row) => ({
      ...row,
      database_review_status: sourceStatus(row),
      ...(resolvedTranscriptionConflicts[row.code]
        ? { resolution_note: resolvedTranscriptionConflicts[row.code] }
        : {}),
      ...(unresolvedCourseConflicts.has(row.code)
        ? { unresolved_conflict: unresolvedCourseConflicts.get(row.code) }
        : {}),
    })),
    excluded_rows: excludedRows.map((row) => ({
      ...row,
      exclusion_reason: row.reason,
    })),
    additional_requirements: data.additional_requirements,
    choice_groups: data.choice_groups,
    review_notes: data.review_notes,
    application_mapping: data.application_mapping,
    academic_review: {
      source_hash_verified: true,
      source_code_page_checks: 132,
      source_title_page_checks: 132,
      resolved_transcription_conflicts: resolvedTranscriptionConflicts,
      unresolved_course_conflicts: Object.fromEntries(unresolvedCourseConflicts),
      unresolved_source_discrepancies: [
        {
          topic: "PE6 source slot",
          semester_table_slot: "A",
          elective_basket_slot: "B",
          application_selection_slot: "PE6",
        },
        {
          topic: "PECST749 credits",
          elective_basket_credits: 5,
          programme_elective_requirement: 3,
          runtime_credit_value: null,
        },
      ],
    },
  };
  const statements = [
    "-- Source-derived CSE catalogue. Kept inactive until source and college rules are approved.",
    "BEGIN;",
    `INSERT INTO public.branches (id,code,name,is_active,catalogue_status,source_file,source_sha256,source_verification,catalogue_metadata) VALUES (${sql(branchId)},'CSE',${sql(data.branch_name)},false,'draft',${sql(relative(root, pdfPath).replaceAll("\\", "/"))},${sql(data.source.sha256)},${sql(sourceVerification)},${jsonSql(metadata)});`,
  ];

  for (const [code, subject] of [...subjects.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    statements.push(
      `INSERT INTO public.subjects (id,code,name,type,is_active) VALUES (${sql(uuidV5(`subject:${code}`))},${sql(code)},${sql(subject.title)},${sql(subject.type)},false);`,
    );
  }

  for (const candidateRow of runtimeRows) {
    const row = sourceRows.get(`${candidateRow.semester}:${candidateRow.code}`);
    const credit = creditDetails(row);
    const metadataForRow = {
      ...row,
      installation_policy: {
        is_active: false,
        auto_enroll_candidate: row.auto_enroll_candidate,
        credit_value_kind: credit.creditValueKind,
        attendance_import: "one student record per registered/fixed/explicitly-selected subject; elective alternatives are not all enrolled",
      },
    };
    const values = [
      uuidV5(`curriculum:CSE:${row.semester}:${row.code}`),
      branchId,
      row.semester,
      uuidV5(`subject:${row.code}`),
      candidateRow.allocation,
      candidateRow.slot,
      candidateRow.rotationKey,
      `KTU B.Tech 2024 CSE Group A; extracted source record; physical PDF page ${row.source_pdf_page}; source SHA-256 ${data.source.sha256}`,
      candidateRow.min,
      candidateRow.max,
      credit.credits,
      credit.creditValueKind,
      row.weekly_hours,
      row.kind,
      row.attendance_mode,
      row.source_pdf_page,
      sourceStatus(row),
      row.auto_enroll_candidate,
    ];
    statements.push(
      `INSERT INTO public.curriculum (id,branch_id,semester,subject_id,allocation_type,selection_slot,rotation_key,source_reference,minimum_selections,maximum_selections,is_active,credits,credit_value_kind,weekly_hours,source_course_kind,attendance_mode,source_page,source_status,auto_enroll_candidate,source_metadata) VALUES (${values.slice(0, 10).map(sql).join(",")},false,${values.slice(10).map(sql).join(",")},${jsonSql(metadataForRow)});`,
    );
  }
  statements.push("COMMIT;");
  return statements.join("\n");
}

export function buildFreshInstall() {
  const data = JSON.parse(readFileSync(sourcePath, "utf8"));
  const candidate = JSON.parse(readFileSync(candidatePath, "utf8"));
  const verification = JSON.parse(readFileSync(verificationPath, "utf8"));
  const pdfHash = existsSync(pdfPath)
    ? createHash("sha256").update(readFileSync(pdfPath)).digest("hex")
    : null;
  const { sourceRows, subjects } = validateCatalogue(data, candidate, verification, pdfHash);
  const sourceVerification = "hash_matched";
  const foundationDir = resolve(root, "database", "foundation-v2");
  const readFoundation = (name) =>
    readFileSync(resolve(foundationDir, name), "utf8").replace(/\r\n/g, "\n").trim();
  const grantSql = readFoundation("writer-auth-grants.sql")
    .replace(/^--.*\r?\n/gm, "")
    .trim();

  const parts = [
    `-- ACADYRA_FRESH_INSTALL.sql
-- Fresh disposable local Supabase only; not a hosted migration or production installer.
-- Before running, set acadyra.install_mode=disposable-local in this psql session.
-- Requires native Supabase Auth roles/schema and permission to SET ROLE supabase_admin.
-- The source PDF is ${sourceVerification}; all catalogue and course rows remain draft/inactive.
-- The source PDF is not included in this repository; its hash and review evidence are in db01-native/validation.json.
-- This combined actor script is disposable-local only and is not a hosted Supabase installation procedure.
-- writer-auth-grants.sql is privileged separately with SET ROLE supabase_admin; hosted feasibility is unverified.
-- No existing rows, Auth users, or credentials are removed or modified.
DO $$ BEGIN
 IF current_setting('acadyra.install_mode',true) IS DISTINCT FROM 'disposable-local' THEN
  RAISE EXCEPTION 'Set acadyra.install_mode=disposable-local for an explicitly disposable target';
 END IF;
 IF inet_server_addr() IS NULL OR host(inet_server_addr()) NOT IN ('127.0.0.1','::1') THEN
  RAISE EXCEPTION 'Fresh installation requires a loopback-only local database connection';
 END IF;
 IF to_regprocedure('auth.uid()') IS NULL OR to_regrole('supabase_admin') IS NULL THEN
  RAISE EXCEPTION 'Native Supabase Auth and its local supabase_admin role are required';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
  RAISE EXCEPTION 'Fresh installation requires an empty public schema';
 END IF;
END $$;`,
    readFoundation("bootstrap.sql"),
    readFoundation("writer-role.sql"),
    `-- This narrow grant must be executed as the managed Auth schema/function owner.
SET ROLE supabase_admin;
${grantSql}
RESET ROLE;`,
    readFoundation("operations.sql"),
    buildCatalogueSeed(data, candidate, sourceRows, subjects, sourceVerification),
    `DO $verify$
DECLARE row_counts integer[];
BEGIN
 SELECT array_agg(n ORDER BY semester) INTO row_counts
 FROM (
  SELECT c.semester,count(*)::integer AS n
  FROM public.curriculum c
  JOIN public.branches b ON b.id=c.branch_id
  WHERE b.code='CSE'
  GROUP BY c.semester
 ) counts;
 IF row_counts IS DISTINCT FROM ARRAY[9,10,9,18,15,16,21,9] THEN
  RAISE EXCEPTION 'CSE course-row counts do not match the reviewed source: %',row_counts;
 END IF;
 IF (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE')<>107
 OR (SELECT jsonb_array_length(catalogue_metadata->'choice_groups') FROM public.branches WHERE code='CSE')<>26
 OR (SELECT jsonb_array_length(catalogue_metadata->'excluded_rows') FROM public.branches WHERE code='CSE')<>25
 OR (SELECT jsonb_array_length(catalogue_metadata->'source_rows') FROM public.branches WHERE code='CSE')<>132 THEN
  RAISE EXCEPTION 'Unexpected CSE seed inventory';
 END IF;
 IF (SELECT catalogue_metadata->>'source_row_count' FROM public.branches WHERE code='CSE')<>'132'
 OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects s ON s.id=c.subject_id JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND s.type='unverified')
 OR EXISTS(SELECT 1 FROM public.curriculum c JOIN public.subjects s ON s.id=c.subject_id JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND s.code LIKE 'OECST%')
 OR (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.source_status='conflict_review_required')<>2 THEN
  RAISE EXCEPTION 'Unexpected CSE source metadata or excluded open-elective rows';
 END IF;
 IF EXISTS(SELECT 1 FROM public.branches WHERE code='CSE' AND (is_active OR catalogue_status<>'draft' OR source_verification NOT IN ('missing','hash_matched'))) THEN
  RAISE EXCEPTION 'CSE catalogue must remain draft and inactive';
 END IF;
 IF EXISTS(SELECT 1 FROM public.subjects WHERE type='unverified' AND is_active) THEN
  RAISE EXCEPTION 'Unverified subject types must remain inactive';
 END IF;
 IF EXISTS(SELECT 1 FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.is_active)
 OR (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.credit_value_kind='conditional')<>11
 OR (SELECT count(*) FROM public.curriculum c JOIN public.branches b ON b.id=c.branch_id WHERE b.code='CSE' AND c.credits IS NULL)<>1 THEN
  RAISE EXCEPTION 'Unexpected draft state or credit semantics';
 END IF;
END
$verify$;
SELECT c.semester,count(*) AS source_rows,
       count(*) FILTER(WHERE c.source_status='conflict_review_required') AS unresolved_conflicts
FROM public.curriculum c
JOIN public.branches b ON b.id=c.branch_id
WHERE b.code='CSE'
GROUP BY c.semester
ORDER BY c.semester;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.branches WHERE code='CSE')
 OR EXISTS(SELECT 1 FROM public.subjects WHERE code='GAMAT101') THEN
  RAISE EXCEPTION 'Draft CSE catalogue is visible to authenticated clients';
 END IF;
 IF has_table_privilege(current_user,'public.curriculum','INSERT')
 OR has_table_privilege(current_user,'public.student_subjects','INSERT') THEN
  RAISE EXCEPTION 'Authenticated direct-write privileges are unexpectedly granted';
 END IF;
END $$;
RESET ROLE;`,
  ];
  return `${parts.join("\n\n")}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const generated = buildFreshInstall();
  if (process.argv.includes("--check")) {
    const current = readFileSync(outputPath, "utf8").replace(/\r\n/g, "\n");
    assert(current === generated, "ACADYRA_FRESH_INSTALL.sql is stale; regenerate it");
    console.log("ACADYRA_FRESH_INSTALL.sql is current.");
  } else {
    writeFileSync(outputPath, generated, "utf8");
    console.log(`Generated ${relative(root, outputPath)}.`);
  }
}
