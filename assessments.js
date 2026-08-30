const TOPICS = {
  1: {
    name: "Python basics",
    principle: "Read Python expressions by their precise language semantics, especially identity, truthiness, mutation, and iterator consumption. A compact expression is safe only when it preserves every meaningful input and ownership contract."
  },
  2: {
    name: "Naming conventions",
    principle: "Names are part of the interface because they communicate units, state, ownership, and side effects before the implementation is read. Prefer names that let a caller predict correct use without reconstructing hidden context."
  },
  3: {
    name: "Loops and boundaries",
    principle: "Trace the first, final, empty, and repeated states of every loop, including how cursors and collections change. Iteration is correct only when its boundaries and termination condition cover every required item exactly as intended."
  },
  4: {
    name: "Functions and state",
    principle: "Review who owns mutable state, when defaults are evaluated, and whether a function hides writes or lifetime assumptions. Functions are predictable when inputs, outputs, side effects, and resource ownership are explicit."
  },
  5: {
    name: "Error handling",
    principle: "Handle an error only where the code can add context, recover safely, or translate it into a stable boundary contract. Preserve the original cause and never convert failure into false success."
  },
  6: {
    name: "Test design",
    principle: "Tests should prove observable contracts at useful boundaries and fail for one understandable reason. Control nondeterminism explicitly while avoiding mocks that merely duplicate the implementation."
  },
  7: {
    name: "Time complexity",
    principle: "Estimate work from the size of production inputs and multiply costs across nested or repeated operations. Optimize the dominant growth term only after confirming the required behavior and data scale."
  },
  8: {
    name: "Space complexity",
    principle: "Account for peak live memory, not only the size of the returned value. Copies, materialization, retained references, and unbounded buffers can dominate memory even when the algorithm looks linear."
  },
  9: {
    name: "Concurrency safety",
    principle: "Treat every await, thread boundary, shared mutation, and multi-step update as a possible interleaving point. Concurrency is safe when ownership, ordering, cancellation, and atomicity remain correct under overlap."
  },
  10: {
    name: "Production reliability",
    principle: "Review production changes for mixed versions, partial failure, observability, rollback, and secret exposure. Safe operation requires bounded impact and recovery evidence, not only correct behavior on a healthy request."
  }
};

const CORRECT = { issue: 40, impact: 25, action: 25, tone: 10 };
const WRONG = { issue: 0, impact: 0, action: 0, tone: 0 };

function makeQuestion(testId, raw) {
  const topic = TOPICS[raw.levelId];
  return {
    id: `${testId}-${raw.id}`,
    levelId: raw.levelId,
    issue: topic.name,
    title: raw.title,
    context: raw.context,
    code: raw.code,
    question: raw.question ?? "Which review comment best identifies the primary risk?",
    hint: "Assessment questions do not provide coach hints.",
    options: raw.options.map((text, index) => ({
      id: String.fromCharCode(97 + index),
      text,
      feedback: "",
      scores: index === raw.correctIndex ? CORRECT : WRONG
    })),
    correctOptionId: String.fromCharCode(97 + raw.correctIndex),
    explanation: raw.explanation,
    principle: topic.principle,
    correctedCode: raw.correctedCode ?? "Review the correct option and explanation after the assessment.",
    seconds: 120
  };
}

function test(id, title, afterLevel, coveredLevelIds, prerequisiteTestIds, rawQuestions) {
  return {
    id,
    title,
    afterLevel,
    coveredLevelIds,
    prerequisiteTestIds,
    durationSeconds: 30 * 60,
    questionCount: 15,
    passingPercentage: 70,
    questions: rawQuestions.map((question) => makeQuestion(id, question))
  };
}

const TEST_1_QUESTIONS = [
  {
    id: "basics-false-timeout", levelId: 1, title: "A disabled timeout becomes sixty seconds",
    context: "A timeout of zero intentionally disables the client-side timer.",
    code: "def timeout(config):\n    return config.get('timeout_seconds') or 60",
    options: [
      "The fallback treats a valid zero as missing; default only when the configured value is None.",
      "The function should reject zero because every network call needs a finite client-side timeout.",
      "Convert the configured value to float before using or so numeric zero is preserved correctly.",
      "Use setdefault so the sixty-second fallback is written into the shared configuration object."
    ], correctIndex: 0,
    explanation: "Boolean fallback replaces every falsy value, including the explicitly meaningful zero."
  },
  {
    id: "basics-runtime-string", levelId: 1, title: "A runtime string compared by identity",
    context: "The status value is decoded from an incoming JSON request.",
    code: "def accepted(status):\n    return status is 'accepted'",
    options: [
      "Normalize status with strip before comparing so surrounding whitespace cannot affect identity.",
      "Validate status against a tuple first, then retain is because validated strings are interned.",
      "Use equality because equal runtime strings are not guaranteed to be the same object.",
      "Replace the literal with a module constant so identity comparison is stable across requests."
    ], correctIndex: 2,
    explanation: "Identity is about the exact object, while this contract depends on equal text values."
  },
  {
    id: "basics-default-list", levelId: 1, title: "Request data leaks through a mutable default",
    context: "Each request should start with a fresh collection of audit entries.",
    code: "def audit(event, entries=[]):\n    entries.append(event)\n    return entries",
    options: [
      "Return tuple(entries) so later callers cannot mutate audit history after the function returns.",
      "Copy entries after append so the returned collection is independent of the default object.",
      "Clear entries before append so the shared list behaves like a new collection for each call.",
      "The default list is shared across calls; use None and create a new list inside the function."
    ], correctIndex: 3,
    explanation: "Default argument objects are created once, so mutations survive into later calls."
  },
  {
    id: "basics-generator-membership", levelId: 1, title: "A generator is checked and then returned",
    context: "The caller expects every matching user after the access check.",
    code: "def admins(users):\n    result = (u for u in users if u.is_admin)\n    if next(result, None) is None:\n        return []\n    return list(result)",
    options: [
      "next consumes the first administrator; materialize once or include that item in the result.",
      "Replace the generator with filter because filter can be safely traversed after checking its first value.",
      "Call iter(result) before list so Python rewinds the generator to its original starting position.",
      "Use len(result) to check for emptiness without advancing the underlying user iterator."
    ], correctIndex: 0,
    explanation: "Reading the first item advances the one-pass generator and silently drops that user."
  },
  {
    id: "basics-chain", levelId: 1, title: "The upper bound never sees the score",
    context: "Scores outside the configured inclusive range must be rejected.",
    code: "def valid(score, low, high):\n    return score >= low <= high",
    options: [
      "Cast all values to int because mixed numeric types cause chained comparisons to skip a bound.",
      "The chain compares low with high, not score with high; use low <= score <= high.",
      "Change the second operator to >= so both comparisons point toward the score value.",
      "Check low < high first and keep the current expression for validating individual scores."
    ], correctIndex: 1,
    explanation: "Python chains through the middle operand, which is low in the faulty expression."
  },
  {
    id: "basics-nested-copy", levelId: 1, title: "A shallow copy still changes shared routing",
    context: "The base configuration must remain unchanged across tenants.",
    code: "def add_region(base, region):\n    result = base.copy()\n    result['routing']['regions'].append(region)\n    return result",
    options: [
      "Use list.append on a tuple conversion so the nested value becomes immutable before mutation.",
      "Copy base a second time because two shallow copies cover the two nested container levels.",
      "Freeze result after the append so future callers cannot change the base configuration again.",
      "The nested objects remain shared; copy or rebuild the full mutable path before appending."
    ], correctIndex: 3,
    explanation: "A shallow copy protects only the outer mapping and preserves nested aliases."
  },
  {
    id: "naming-unit", levelId: 2, title: "A duration with no unit",
    context: "One caller supplies milliseconds while the storage adapter expects seconds.",
    code: "def save(job, timeout):\n    store.write(job, ttl=timeout)",
    options: [
      "Rename timeout to timeout_seconds and convert milliseconds at the caller boundary explicitly.",
      "Rename timeout to ttl because shorter names reduce duplication with the adapter keyword.",
      "Add a comment saying timeout uses seconds while keeping the public parameter unchanged.",
      "Accept either unit and infer milliseconds whenever the numeric value is greater than one thousand."
    ], correctIndex: 0,
    explanation: "An explicit unit in the interface prevents plausible but incompatible numeric inputs."
  },
  {
    id: "naming-negative-bool", levelId: 2, title: "A double-negative feature flag",
    context: "Callers frequently misread whether True enables or disables delivery.",
    code: "def send(message, is_not_disabled):\n    if not is_not_disabled:\n        return\n    deliver(message)",
    options: [
      "Rename the function deliver so the parameter no longer needs to describe delivery behavior.",
      "Replace the Boolean with an integer where one means enabled and zero means disabled.",
      "Use a positive name such as delivery_enabled and branch directly on that condition.",
      "Shorten the parameter to disabled and preserve the leading not in the branch."
    ], correctIndex: 2,
    explanation: "Positive predicate names remove mental negation and make call sites easier to verify."
  },
  {
    id: "naming-builtin-id", levelId: 2, title: "A built-in name loses domain meaning",
    context: "The function later needs Python's id helper during diagnostic logging.",
    code: "def load(record):\n    id = record.external_id\n    return repository.get(id)",
    options: [
      "Import builtins and call builtins.id later so the short local name can remain unchanged.",
      "Rename the local external_id to preserve built-in access and identify its domain.",
      "Rename record to item because the current name is longer than the value it contains.",
      "Move id to module scope so every repository call uses one standardized identifier variable."
    ], correctIndex: 1,
    explanation: "The local shadows a built-in and hides which identifier namespace the repository expects."
  },
  {
    id: "naming-state", levelId: 2, title: "A numbered variable hides lifecycle state",
    context: "The second value is the order after fraud screening, not a generic temporary.",
    code: "data2 = screen_for_fraud(data1)\nif data2.risk > limit:\n    hold(data2)",
    options: [
      "Rename data2 to screened_order so its completed state is visible to callers.",
      "Rename data1 to data0 so numbering begins at zero and follows Python indexing conventions.",
      "Use result for data2 because it is the immediate result of the screening function.",
      "Inline the screening call into the condition so neither numbered variable needs a name."
    ], correctIndex: 0,
    explanation: "A lifecycle name tells reviewers what guarantees the value has acquired."
  },
  {
    id: "naming-collection", levelId: 2, title: "A plural name stores one account",
    context: "The lookup returns a single account or None.",
    code: "users = repository.find_user(user_id)\nif users:\n    notify(users)",
    options: [
      "Change find_user to find_users so the function name matches the plural local variable.",
      "Wrap the result in a list so plural naming remains accurate for a single returned account.",
      "Rename users to user so cardinality is visible and future iteration is not implied.",
      "Use account_data because generic data naming avoids coupling to the repository model."
    ], correctIndex: 2,
    explanation: "Singular and plural names should accurately reveal cardinality at the use site."
  },
  {
    id: "naming-side-effect", levelId: 2, title: "A getter changes persistent state",
    context: "Calling this helper marks a notification as read in the database.",
    code: "def get_notification(notification_id):\n    item = repo.load(notification_id)\n    repo.mark_read(item)\n    return item",
    options: [
      "Rename item to notification; the function name can remain because the return value is unchanged.",
      "Remove the return value so callers understand that the function is primarily a command.",
      "Move mark_read into repo.load so every getter consistently applies the same hidden side effect.",
      "Expose the write in the API name or split the read and mark operations."
    ], correctIndex: 3,
    explanation: "A getter-shaped name conceals a durable write and makes harmless-looking calls unsafe."
  },
  {
    id: "loops-final-boundary", levelId: 3, title: "The final day is excluded from the report",
    context: "Both the start and end date belong in the requested reporting window.",
    code: "day = start\nwhile day < end:\n    emit(day)\n    day += timedelta(days=1)",
    options: [
      "The strict boundary omits end; use an inclusive condition when the contract includes the final day.",
      "Increment day before emit so every emitted value has already moved beyond the starting boundary.",
      "Replace while with range because date values cannot be compared reliably in loop conditions.",
      "Subtract one day from end so the loop terminates before attempting the final calendar value."
    ], correctIndex: 0,
    explanation: "A strict less-than condition stops immediately before the explicitly inclusive final date."
  },
  {
    id: "flow-loop-else", levelId: 3, title: "A loop else is treated like an if else",
    context: "Every unhealthy server must be alerted; the all-healthy alert should run only when no unhealthy server exists.",
    code: "for server in servers:\n    if not server.healthy:\n        alert(server)\nelse:\n    alert('all healthy')",
    options: [
      "Add continue after alert(server) so the loop else knows an unhealthy server was handled.",
      "Loop else depends on break, not the inner condition. Track whether any unhealthy server was seen, then alert all healthy only when none were seen.",
      "Indent else beneath the if so it executes for each healthy server instead of after the loop.",
      "Replace for with while because only while loops support a reliable completion else branch."
    ], correctIndex: 1,
    explanation: "The current else runs after normal loop exhaustion even when unhealthy servers were alerted. Explicit aggregate state preserves every unhealthy alert and suppresses the all-healthy message."
  },
  {
    id: "loops-remove-walking", levelId: 3, title: "Removing items while walking the same list",
    context: "Every expired token must be removed from the collection.",
    code: "for token in tokens:\n    if token.expired:\n        tokens.remove(token)",
    options: [
      "Sort tokens by expiry first so adjacent removals occur in chronological order.",
      "Use enumerate and remove by index because indices remain stable during list mutation.",
      "Mutating shifts later elements and can skip them; filter into a new list or iterate over a copy.",
      "Replace remove with pop without an index so Python always deletes the current loop element."
    ], correctIndex: 2,
    explanation: "Deleting from the traversed list shifts the next element beneath the iterator's current position."
  },
  {
    id: "loops-cursor-stall", levelId: 3, title: "The pagination cursor never advances",
    context: "The job must terminate after reading every page exactly once.",
    code: "cursor = None\nwhile True:\n    page = fetch_page(cursor)\n    process(page.items)\n    if not page.next_cursor:\n        break",
    options: [
      "Assign cursor = page.next_cursor before the next iteration so the loop does not refetch the same page.",
      "Remove the break because a missing next cursor should cause fetch_page to restart from the beginning.",
      "Initialize cursor to an empty string because None prevents the API from generating later cursors.",
      "Process page items after the break check so the final page is deliberately ignored at termination."
    ], correctIndex: 0,
    explanation: "The fetched continuation token is tested but never stored, so a non-final page repeats forever."
  },
  {
    id: "flow-any-generator", levelId: 3, title: "All checks run despite an early success",
    context: "The function should stop expensive permission checks after the first allowed resource.",
    code: "return any([can_access(user, item) for item in items])",
    options: [
      "Replace any with all so the first denied item stops the permission scan immediately.",
      "Sort items by identifier before checking so access decisions occur in deterministic order.",
      "Cache the list comprehension because later calls may reuse the computed permission values.",
      "Use a generator expression so any can stop after the first successful permission check."
    ], correctIndex: 3,
    explanation: "The list is fully built before any sees it, eliminating the desired short-circuit behavior."
  },
  {
    id: "loops-zip-truncation", levelId: 3, title: "A recipient silently loses a message",
    context: "The function must send one message to every recipient and reject mismatched inputs.",
    code: "for recipient, message in zip(recipients, messages):\n    send(recipient, message)",
    options: [
      "Use enumerate so recipients and messages are paired by an explicit numeric position.",
      "zip stops at the shorter input; validate equal lengths or use a strict zip operation.",
      "Sort both collections so their shortest elements align before the iteration begins.",
      "Reverse the longer collection because zip consumes unmatched values from its far end."
    ], correctIndex: 1,
    explanation: "Ordinary zip truncates to the shorter iterable without reporting the missing recipient or message."
  }
];

const TEST_2_QUESTIONS = [
  {
    id: "basics-bool-key", levelId: 1, title: "Two counters collapse into one dictionary key",
    context: "Boolean success and numeric status code 1 are separate reporting dimensions.",
    code: "counts = {True: 0, 1: 0}\ncounts[True] += 1\ncounts[1] += 1",
    options: [
      "Use OrderedDict so insertion order preserves Boolean and integer keys as separate buckets.",
      "True equals 1 and shares its hash; encode the categories with distinct labels or fields.",
      "Insert 1 before True so Python creates the numeric bucket before testing Boolean equality.",
      "Store float counters because integer values cause the two dictionary keys to merge."
    ], correctIndex: 1,
    explanation: "Dictionary keys use equality and hashing, under which True and 1 are the same key."
  },
  {
    id: "basics-single-tuple", levelId: 1, title: "Parentheses do not create a one-item tuple",
    context: "Only the exact role admin should be accepted.",
    code: "ALLOWED = ('admin')\nreturn role in ALLOWED",
    options: [
      "The value is a string, so membership performs substring matching; add a trailing comma or use equality.",
      "Convert role to a tuple because membership requires both operands to use the same container type.",
      "Wrap ALLOWED in list at the comparison site so Python treats it as one complete role value.",
      "Use is instead of in because the constant stores exactly one interned role string."
    ], correctIndex: 0,
    explanation: "A trailing comma creates a singleton tuple; parentheses alone only group the string."
  },
  {
    id: "basics-floor-average", levelId: 1, title: "Latency averages are rounded down",
    context: "The dashboard promises the exact arithmetic mean of integer samples.",
    code: "def average(samples):\n    return sum(samples) // len(samples)",
    options: [
      "Cast len(samples) to float while retaining floor division to keep decimal precision.",
      "Round the current result to two decimals after floor division for stable dashboard output.",
      "Use decimal strings for every sample because integers cannot produce an exact average.",
      "Floor division discards the fraction; use true division to preserve values such as 10.5."
    ], correctIndex: 3,
    explanation: "Floor division removes fractional information before any later formatting occurs."
  },
  {
    id: "naming-domain-id", levelId: 2, title: "Two identifier domains share one name",
    context: "The service accepts a customer-facing order number and loads an internal database row.",
    code: "def load_order(id):\n    id = lookup_internal_id(id)\n    return repo.get(id)",
    options: [
      "Use order_number and internal_order_id so the state change and identifier domains remain visible.",
      "Rename both values key because repositories conventionally accept keys rather than identifiers.",
      "Keep id but add a type comment after reassignment to document that its meaning changed.",
      "Inline lookup_internal_id into repo.get so the identifier cannot be used between operations."
    ], correctIndex: 0,
    explanation: "Reusing id hides a domain transition that reviewers and callers must distinguish."
  },
  {
    id: "naming-predicate", levelId: 2, title: "A predicate name promises the opposite condition",
    context: "True means the account may still sign in.",
    code: "def is_blocked(account):\n    return account.failed_attempts < 5",
    options: [
      "Rename failed_attempts to attempts so the comparison reads more naturally.",
      "Change the threshold to <= 5 so the function better matches the word blocked.",
      "Rename the predicate to can_sign_in or reverse the expression so its name and truth value agree.",
      "Return 1 and 0 instead of Boolean values so callers interpret the result explicitly."
    ], correctIndex: 2,
    explanation: "The implementation returns eligibility while the name claims it returns blocked state."
  },
  {
    id: "naming-command", levelId: 2, title: "A command is disguised as validation",
    context: "The helper charges the card when the payload is valid.",
    code: "def validate_payment(payment):\n    assert_valid(payment)\n    gateway.charge(payment)\n    return True",
    options: [
      "Return the gateway response instead of True so callers can inspect the hidden side effect.",
      "Rename payment to request because validation functions conventionally accept request objects.",
      "Move charge into assert_valid so all validation behavior remains in one private helper.",
      "Split validation from charging or name the command charge_payment so the write is explicit."
    ], correctIndex: 3,
    explanation: "A validation-shaped API should not conceal an irreversible external command."
  },
  {
    id: "loops-final-batch", levelId: 3, title: "The final partial batch disappears",
    context: "Every event must be emitted, including a last batch smaller than the configured size.",
    code: "batch = []\nfor event in events:\n    batch.append(event)\n    if len(batch) == size:\n        emit(batch)\n        batch = []",
    options: [
      "Emit a non-empty remainder after the loop so events below the final full boundary are not lost.",
      "Use a tuple for batch because tuples automatically flush when their configured size is reached.",
      "Change equality to greater-than so oversized batches are emitted on a later iteration.",
      "Initialize batch with one placeholder so the final real event always completes a full batch."
    ], correctIndex: 0,
    explanation: "Only exact full batches are emitted inside the loop, leaving the final remainder unprocessed."
  },
  {
    id: "flow-nested-break", levelId: 3, title: "Break exits only the inner loop",
    context: "Processing must stop after the first matching account across all batches.",
    code: "for batch in batches:\n    for account in batch:\n        if account.id == target:\n            found = account\n            break",
    options: [
      "Replace break with continue so both loops advance after the matching account is stored.",
      "The outer loop continues and may overwrite work; return, use a helper, or propagate the found state.",
      "Add an else to the inner loop because loop else exits every enclosing loop after a match.",
      "Reverse the two loops so break naturally applies to the complete batch collection."
    ], correctIndex: 1,
    explanation: "A break affects only its nearest enclosing loop, leaving outer iteration active."
  },
  {
    id: "loops-zero-chunk", levelId: 3, title: "A zero chunk size prevents progress",
    context: "Configuration parsing permits zero and the worker must never spin forever.",
    code: "start = 0\nwhile start < len(items):\n    process(items[start:start + chunk_size])\n    start += chunk_size",
    options: [
      "Move the increment before process so the first chunk begins after the initial position.",
      "Break when the slice is empty because an empty chunk proves every item was processed.",
      "Validate chunk_size is positive before the loop so the cursor always advances toward termination.",
      "Use modulo on start so the cursor wraps to a valid collection index after every batch."
    ], correctIndex: 2,
    explanation: "With a zero chunk size, both the slice and cursor remain unchanged on every iteration."
  },
  {
    id: "state-mutable-default", levelId: 4, title: "A function remembers previous callers",
    context: "Each invocation should collect its own validation messages.",
    code: "def validate(payload, errors=[]):\n    if not payload:\n        errors.append('missing')\n    return errors",
    options: [
      "Clear errors at the end so callers receive an empty list after every completed validation.",
      "The default list is shared across calls; use None and allocate request-owned state inside.",
      "Convert errors to a tuple before append so later callers cannot reuse the same collection.",
      "Move errors to a module constant because shared validation messages are cheaper to allocate."
    ], correctIndex: 1,
    explanation: "The mutable default object is created once and accumulates messages across independent calls."
  },
  {
    id: "state-tenant-global", levelId: 4, title: "Tenant state is stored in a process global",
    context: "Concurrent requests from different tenants share this service process.",
    code: "current_tenant = None\n\ndef handle(request):\n    global current_tenant\n    current_tenant = request.tenant\n    return load_orders()",
    options: [
      "Pass tenant context explicitly or use a correctly request-scoped mechanism instead of mutable global state.",
      "Reset current_tenant after load_orders so later requests cannot observe the previous tenant.",
      "Protect only the assignment with a lock so concurrent requests serialize the global write.",
      "Move current_tenant to a configuration module so business functions no longer declare global."
    ], correctIndex: 0,
    explanation: "Overlapping requests can overwrite the shared tenant before another request finishes reading it."
  },
  {
    id: "state-late-binding", levelId: 4, title: "Every callback uses the final loop value",
    context: "Each registered callback must retain the identifier from its own loop iteration.",
    code: "callbacks = []\nfor user_id in user_ids:\n    callbacks.append(lambda: notify(user_id))",
    options: [
      "Sort user_ids so the final captured identifier is deterministic across every process run.",
      "Replace lambda with a nested function because named closures capture loop variables by value.",
      "Run each callback immediately so no callback survives long enough to observe later state.",
      "Bind the current identifier as a default argument or create a factory that owns each value."
    ], correctIndex: 3,
    explanation: "Python closures look up the shared loop variable when invoked, after it holds the final value."
  },
  {
    id: "errors-false-empty", levelId: 5, title: "A service failure becomes an empty result",
    context: "An empty list means the upstream service successfully returned no orders.",
    code: "try:\n    return client.list_orders()\nexcept Exception:\n    return []",
    options: [
      "Catch only recoverable failures and preserve failure distinctly so callers do not treat it as valid emptiness.",
      "Log the exception at debug level before returning the empty list as the stable contract.",
      "Retry every exception once because a second request converts programming defects into success.",
      "Return None for both failures and valid empty responses so callers handle one absence state."
    ], correctIndex: 0,
    explanation: "The handler collapses operational failure and a successful empty response into the same value."
  },
  {
    id: "errors-retry-all", levelId: 5, title: "Every failure is considered retryable",
    context: "Invalid credentials cannot succeed without a configuration change.",
    code: "for attempt in range(3):\n    try:\n        return client.fetch()\n    except Exception:\n        time.sleep(1)",
    options: [
      "Increase the attempt count because authentication failures may need more time to settle.",
      "Classify failures and retry only transient conditions with bounded backoff; fail fast on permanent errors.",
      "Remove sleep so permanent failures are exhausted quickly without delaying the caller.",
      "Catch BaseException so cancellation and shutdown signals follow the same retry policy."
    ], correctIndex: 1,
    explanation: "A blanket retry wastes time on permanent errors and can hide the cause after attempts are exhausted."
  },
  {
    id: "errors-lost-cause", levelId: 5, title: "The domain error lacks an explicit cause",
    context: "Callers require OrderError, and error tooling requires the underlying DatabaseError through __cause__.",
    code: "try:\n    repository.save(order)\nexcept DatabaseError:\n    raise OrderError('save failed') from None",
    options: [
      "Expose the raw database message to callers so no information is lost at the API boundary.",
      "Catch DatabaseError as error and raise OrderError('save failed') from error to establish the explicit cause.",
      "Catch Exception instead so every lower-level failure receives the same domain translation.",
      "Return OrderError as a value because returned errors keep more traceback detail than raised ones."
    ], correctIndex: 1,
    explanation: "Using from None deliberately suppresses the database context; explicit chaining preserves the stable boundary error and makes the repository failure its cause."
  },
  {
    id: "tests-no-assertion", levelId: 6, title: "The test proves only that code runs",
    context: "The discount contract requires a precise total for premium customers.",
    code: "def test_premium_discount():\n    order = premium_order()\n    calculate_total(order)",
    options: [
      "Assert the observable discounted total and any required boundary effect so the contract can fail visibly.",
      "Mock calculate_total because invoking the real function makes the test an integration test.",
      "Rename the test to test_calculate_total because descriptive naming replaces a redundant assertion.",
      "Add several more premium orders without assertions so the code executes across broader input shapes."
    ], correctIndex: 0,
    explanation: "A test with no assertion passes regardless of whether the required discount is calculated."
  },
  {
    id: "tests-real-sleep", levelId: 6, title: "A unit test waits five real seconds",
    context: "The retry delay is policy, not behavior that requires wall-clock waiting.",
    code: "def test_retry_delay():\n    retry_job()\n    time.sleep(5)\n    assert attempts() == 2",
    options: [
      "Increase the sleep to the production retry interval so the test matches real scheduling exactly.",
      "Inject a fake scheduler or clock and advance it deterministically instead of waiting in real time.",
      "Retry the entire test on failure because scheduling variability is expected in time-based assertions.",
      "Remove the attempt assertion because completing the sleep already proves a retry happened."
    ], correctIndex: 1,
    explanation: "Real sleeps make the suite slow and nondeterministic while adding no evidence beyond controlled time."
  },
  {
    id: "tests-shared-fixture", levelId: 6, title: "One test mutates another test's fixture",
    context: "Tests may run in any order or concurrently.",
    code: "DEFAULT_USER = {'roles': []}\n\ndef test_admin():\n    DEFAULT_USER['roles'].append('admin')",
    options: [
      "Clear roles at the end of the test because teardown always runs after assertion failures.",
      "Run this test first so later tests consistently observe the administrator role.",
      "Create fresh mutable fixture data per test so execution order cannot change another test's inputs.",
      "Convert roles to a set because set mutations do not persist across test functions."
    ], correctIndex: 2,
    explanation: "The module-level mutable dictionary survives across test cases and makes outcomes order-dependent."
  }
];

const FINAL_TEST_QUESTIONS = [
  {
    id: "basics-eager-default", levelId: 1, title: "A default expression performs work even on a hit",
    context: "load_remote is expensive and should run only when the cache key is absent.",
    code: "value = cache.get(key, load_remote(key))",
    options: [
      "The default argument is evaluated before get runs; check membership or use a lazy cache-loading API.",
      "Wrap load_remote in list so Python delays evaluation until cache.get consumes the default.",
      "Move the call to a module constant so the remote value is fetched only once per process.",
      "Use cache.setdefault(key, load_remote(key)) because setdefault evaluates its fallback only when the key is absent."
    ], correctIndex: 0,
    explanation: "Python evaluates function arguments eagerly, so the remote call happens even when the cache contains a value."
  },
  {
    id: "basics-string-bool", levelId: 1, title: "The text false becomes true",
    context: "The environment variable contains the literal text false.",
    code: "FEATURE_ON = bool(os.getenv('FEATURE_ON', 'false'))",
    options: [
      "Call lower after bool so the Boolean value follows case-insensitive text semantics.",
      "Any non-empty string is truthy; parse an explicit allowlist such as {'true', '1'} instead.",
      "Use int on every environment value because Python converts both true and false strings to numbers.",
      "Remove the default so a missing environment variable and false both become the same safe value."
    ], correctIndex: 1,
    explanation: "bool evaluates string emptiness, not the human meaning of the string's characters."
  },
  {
    id: "naming-rate-unit", levelId: 2, title: "A retry rate hides its time window",
    context: "One service supplies retries per minute and another supplies retries per second.",
    code: "def configure(retry_rate):\n    limiter.set_rate(retry_rate)",
    options: [
      "Rename the adapter method to configure so both APIs share a generic setup vocabulary.",
      "Convert every rate below sixty because smaller values most likely represent per-second inputs.",
      "Encode the window in the parameter and boundary API, such as retries_per_minute.",
      "Replace the numeric rate with a Boolean that indicates whether retries are aggressive."
    ], correctIndex: 2,
    explanation: "A rate is incomplete without its denominator, making two plausible caller interpretations incompatible."
  },
  {
    id: "naming-owner", levelId: 2, title: "A generic client conceals resource ownership",
    context: "Only this object owns and must close the database connection.",
    code: "client = connect_database()\nservice = OrderService(client)",
    options: [
      "Rename client to connection_owner because object names should always describe lifecycle roles.",
      "Name it db_connection and make ownership explicit in the construction or context boundary.",
      "Rename service to client because it calls methods on the database connection.",
      "Use resource for both values so the code remains decoupled from database terminology."
    ], correctIndex: 1,
    explanation: "The generic client name hides both the resource type and the lifecycle contract under review."
  },
  {
    id: "loops-delete-keys", levelId: 3, title: "Dictionary keys are deleted during iteration",
    context: "Every expired session should be removed without interrupting cleanup.",
    code: "for session_id in sessions:\n    if sessions[session_id].expired:\n        del sessions[session_id]",
    options: [
      "Iterate over a snapshot of keys or build a filtered mapping so dictionary size stays stable during traversal.",
      "Replace del with pop because pop never changes dictionary size while an iterator is active.",
      "Sort session identifiers before deletion so Python can update the iterator position correctly.",
      "Use enumerate because numeric positions remain valid after dictionary entries are removed."
    ], correctIndex: 0,
    explanation: "Changing dictionary size during direct iteration raises an error and leaves cleanup incomplete."
  },
  {
    id: "loops-repeated-token", levelId: 3, title: "A repeated pagination token is trusted forever",
    context: "The remote service may return a non-empty token that points to the same page again.",
    code: "while token:\n    page = fetch(token)\n    process(page.items)\n    token = page.next_token",
    options: [
      "Convert token to an integer because numeric cursors cannot repeat across pages.",
      "Process items after updating token so a repeated page is skipped automatically.",
      "Detect non-advancing or previously seen tokens and fail safely instead of looping forever.",
      "Remove the while condition because fetch returns an empty page when pagination is complete."
    ], correctIndex: 2,
    explanation: "A truthy but unchanged continuation token keeps the loop alive while refetching the same page."
  },
  {
    id: "state-cached-list", levelId: 4, title: "Callers can mutate the cached list",
    context: "The cache should remain authoritative across all callers.",
    code: "@cache\ndef enabled_regions():\n    return load_regions()\n\nregions = enabled_regions()\nregions.clear()",
    options: [
      "Call enabled_regions twice because the second call reconstructs a fresh list from the cache.",
      "Document that callers own the list because cached functions conventionally return mutable state.",
      "Move clear into enabled_regions so cache invalidation occurs beside the cached function.",
      "Return an immutable value or defensive copy so callers cannot modify the cached object itself."
    ], correctIndex: 3,
    explanation: "The cache returns the same mutable list object, allowing one caller to alter every later result."
  },
  {
    id: "state-frozen-time", levelId: 4, title: "A default timestamp is frozen at import",
    context: "Each call should record the instant when its event is created.",
    code: "def create_event(created_at=datetime.now()):\n    return Event(created_at=created_at)",
    options: [
      "Use a module constant so the shared timestamp is named and therefore safe to reuse.",
      "Default to None and call the clock inside so the timestamp is evaluated for each invocation.",
      "Copy created_at before constructing Event because datetime objects may change after creation.",
      "Round the default to seconds so repeated calls are expected to share one stable timestamp."
    ], correctIndex: 1,
    explanation: "Default expressions run when the function is defined, so later calls reuse the import-time value."
  },
  {
    id: "errors-return-value", levelId: 5, title: "An exception is returned as ordinary data",
    context: "Callers treat every returned object as a successfully loaded account.",
    code: "def load(account_id):\n    try:\n        return repo.get(account_id)\n    except DatabaseError as error:\n        return error",
    options: [
      "Raise or translate the failure instead of returning it through the successful account result channel.",
      "Convert the exception to string so callers never confuse its type with an account model.",
      "Return None for both missing accounts and database failures so callers handle one absence case.",
      "Attach account_id to the exception object before returning so callers can inspect more context."
    ], correctIndex: 0,
    explanation: "Returning the exception breaks the function's success type and allows failures to flow as valid data."
  },
  {
    id: "errors-partial-write", levelId: 5, title: "A failed second write leaves half a change",
    context: "Balance and ledger entry must become visible together or not at all.",
    code: "account.balance -= amount\nrepo.save(account)\nledger.append(account.id, amount)",
    options: [
      "Write the ledger first because account saving is more reliable than appending audit records.",
      "Use an atomic transaction or durable coordination pattern so the two effects cannot diverge on failure.",
      "Catch the ledger error and log it because the account balance is the primary source of truth.",
      "Retry the complete function without an idempotency key until both writes eventually succeed."
    ], correctIndex: 1,
    explanation: "If the ledger append fails after the account save, durable state no longer satisfies the joint invariant."
  },
  {
    id: "tests-happy-only", levelId: 6, title: "Only the successful response is tested",
    context: "The parser contract also defines empty input and malformed payload behavior.",
    code: "def test_parse():\n    assert parse('{\"ok\": true}') == {'ok': True}",
    options: [
      "Snapshot the successful dictionary so key ordering changes are detected in future releases.",
      "Mock the JSON decoder because parser tests should isolate every standard-library dependency.",
      "Add boundary cases for empty, malformed, and contract-specific inputs with explicit outcomes.",
      "Repeat the valid example several times so intermittent parser behavior becomes visible."
    ], correctIndex: 2,
    explanation: "One happy example provides no evidence for the boundary and failure behavior promised by the parser."
  },
  {
    id: "tests-private-calls", levelId: 6, title: "The test specifies private calls",
    context: "A refactor combines the helpers while preserving the public result and database write.",
    code: "result = service.handle(raw)\nmock_validate.assert_called_once()\nmock_transform.assert_called_once()\nassert result == expected",
    options: [
      "Assert observable output and required boundary effects instead of prescribing private choreography.",
      "Mock every additional helper so future refactors identify exactly which internal call changed.",
      "Remove the result assertion because private call counts already prove the full service contract.",
      "Snapshot the entire mock call sequence and approve changes by updating the snapshot."
    ], correctIndex: 0,
    explanation: "Private call assertions create failures for behavior-preserving refactors and test implementation structure."
  },
  {
    id: "complexity-query-loop", levelId: 7, title: "One database query runs per order",
    context: "The report may contain hundreds of thousands of orders.",
    code: "for order in orders:\n    customer = repo.get_customer(order.customer_id)\n    emit(order, customer)",
    options: [
      "Cache only the most recent customer because adjacent orders usually share ownership.",
      "Batch-load distinct customer identifiers and join in memory or use an appropriate database join.",
      "Sort orders before the loop because ordered requests execute faster at the repository boundary.",
      "Run every query concurrently because unbounded parallelism removes the linear query count."
    ], correctIndex: 1,
    explanation: "The loop creates an N+1 access pattern whose network and database cost grows with every order."
  },
  {
    id: "complexity-prefix-sum", levelId: 7, title: "Every prefix is summed from the beginning",
    context: "The output needs a running total for millions of values.",
    code: "totals = []\nfor index in range(len(values)):\n    totals.append(sum(values[:index + 1]))",
    options: [
      "Replace range with enumerate because enumerate computes prefix totals internally.",
      "Sort values first so each repeated sum receives numbers in ascending order.",
      "Maintain one accumulated total and append it each iteration to make the pass linear.",
      "Convert values to a tuple so each prefix slice reuses the original sequence storage."
    ], correctIndex: 2,
    explanation: "Each iteration re-sums a growing prefix, producing quadratic work and repeated slices."
  },
  {
    id: "space-slice", levelId: 8, title: "A harmless-looking slice doubles peak memory",
    context: "The byte buffer may be several gigabytes and only a read-only window is needed.",
    code: "header = payload[:1_000_000_000]\nparse(header)",
    options: [
      "Use a view or streaming reader so the window does not copy a gigabyte at peak memory.",
      "Call del payload before parse so Python can reconstruct the slice from released memory.",
      "Convert the slice to bytes because immutable values share all backing storage automatically.",
      "Copy the entire payload first so the later slice comes from a compact contiguous allocation."
    ], correctIndex: 0,
    explanation: "A bytes slice creates another large allocation while the original payload remains live."
  },
  {
    id: "space-gather", levelId: 8, title: "All remote responses remain live together",
    context: "Each response can be hundreds of megabytes and there may be thousands of URLs.",
    code: "responses = await asyncio.gather(*(fetch(url) for url in urls))\nfor response in responses:\n    save(response)",
    options: [
      "Increase concurrency so all responses finish before Python's garbage collector runs.",
      "Process bounded batches or completed tasks incrementally so response memory is released over time.",
      "Convert responses to a tuple because tuples retain less memory than lists containing the same objects.",
      "Sort URLs by expected response size so large responses occupy adjacent memory locations."
    ], correctIndex: 1,
    explanation: "Gather retains every completed response until the slowest task finishes and processing begins."
  },
  {
    id: "architecture-global", levelId: 9, title: "Request state leaks through a module singleton",
    context: "The process serves concurrent tenants and each request installs its own account context.",
    code: "current_account = None\n\ndef handle(request):\n    global current_account\n    current_account = request.account\n    return build_report()",
    options: [
      "Protect assignment with a lock so every request eventually observes the most recent account.",
      "Reset current_account after build_report because cleanup prevents overlapping requests from reading it.",
      "Pass request-scoped context explicitly or use a correctly scoped context mechanism instead of shared mutable state.",
      "Move current_account into a separate configuration module so business code no longer owns the singleton."
    ], correctIndex: 2,
    explanation: "A mutable process global has no request isolation and can mix tenant state under concurrency."
  },
  {
    id: "concurrency-lock-order", levelId: 9, title: "Two transfer paths acquire locks in opposite order",
    context: "Transfers between the same two accounts may execute concurrently.",
    code: "# path A\nwith lock(account_a):\n    with lock(account_b):\n        transfer()\n\n# path B\nwith lock(account_b):\n    with lock(account_a):\n        transfer()",
    options: [
      "Increase the lock timeout so each path has enough time to complete before reporting contention.",
      "Acquire both locks in one stable global order so concurrent paths cannot wait on each other cyclically.",
      "Acquire whichever account lock is currently available first, then wait for the other to reduce average contention.",
      "Retry path B after timeout because repeated attempts eventually eliminate every deadlock schedule."
    ], correctIndex: 1,
    explanation: "Opposite nested lock order permits each path to hold one lock while waiting forever for the other."
  },
  {
    id: "reliability-schema", levelId: 10, title: "A required field breaks mixed event versions",
    context: "Producers, consumers, and queued events upgrade independently.",
    code: "class Event(BaseModel):\n    order_id: str\n    region: str  # newly required",
    options: [
      "Coordinate one maintenance window so every producer and consumer changes at exactly the same time.",
      "Discard old events without region because they no longer satisfy the current business schema.",
      "Infer region from order_id and keep it required so consumers need no transitional state.",
      "Introduce the field additively, update writers and tolerant readers, measure adoption, then enforce it."
    ], correctIndex: 3,
    explanation: "A newly required field rejects old-shape events during an unavoidable mixed-version period."
  },
  {
    id: "reliability-secrets", levelId: 10, title: "Diagnostic logs become a credential store",
    context: "Central logs are broadly searchable and retain entries for thirty days.",
    code: "logger.info('request headers=%r', request.headers)",
    options: [
      "Lower the event to debug because production systems never collect or export debug logs.",
      "Hash every header value so operators can correlate credentials without seeing their original text.",
      "Allowlist safe structured metadata and exclude authorization, cookies, and other secrets before logging.",
      "Shorten log retention because an exposed bearer token is safe after the log entry expires."
    ], correctIndex: 2,
    explanation: "Open-ended header logging can persist reusable secrets outside their intended security boundary."
  }
];

export const CURRICULUM_TESTS = [
  test("test-1", "Curriculum Test 1", 3, [1, 2, 3], [], TEST_1_QUESTIONS),
  test("test-2", "Curriculum Test 2", 6, [1, 2, 3, 4, 5, 6], ["test-1"], TEST_2_QUESTIONS),
  test(
    "final-test",
    "Final Curriculum Test",
    10,
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ["test-1", "test-2"],
    FINAL_TEST_QUESTIONS
  )
];

export const ASSESSMENT_QUESTIONS = CURRICULUM_TESTS.flatMap((assessment) =>
  assessment.questions.map((question) => ({ ...question, assessmentId: assessment.id }))
);

export function findCurriculumTest(testId) {
  return CURRICULUM_TESTS.find((assessment) => assessment.id === testId) ?? null;
}

export function testAfterLevel(levelId) {
  return CURRICULUM_TESTS.find((assessment) => assessment.afterLevel === levelId) ?? null;
}
