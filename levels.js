import { QUESTION_ADDITIONS } from "./question-additions.js";
import { QUESTION_EXPANSION_FOUNDATIONS } from "./question-expansion-foundations.js";
import { QUESTION_EXPANSION_CORE } from "./question-expansion-core.js";
import { QUESTION_EXPANSION_ADVANCED } from "./question-expansion-advanced.js";

const QUESTION_EXPANSIONS = {
  ...QUESTION_EXPANSION_FOUNDATIONS,
  ...QUESTION_EXPANSION_CORE,
  ...QUESTION_EXPANSION_ADVANCED
};

const CORRECT = { issue: 40, impact: 25, action: 25, tone: 10 };
const PARTIAL = [
  { issue: 14, impact: 7, action: 7, tone: 10 },
  { issue: 8, impact: 4, action: 5, tone: 9 },
  { issue: 3, impact: 0, action: 1, tone: 8 }
];

function question(issue, value) {
  const correctIndex = value.correctIndex ?? 0;
  const answers = value.distractors.map((item) =>
    typeof item === "string"
      ? { text: item, feedback: "This is related, but it does not address the primary risk." }
      : item
  );
  answers.splice(correctIndex, 0, {
    text: value.answer,
    feedback: "Correct. Open the explanation to consolidate the reasoning and reusable review rule."
  });
  let partialIndex = 0;
  return {
    seconds: 150,
    ...value,
    issue,
    correctOptionId: String.fromCharCode(97 + correctIndex),
    options: answers.map((answer, index) => {
      const isCorrect = index === correctIndex;
      return {
        id: String.fromCharCode(97 + index),
        text: plainChoice(answer.text),
        feedback: answer.feedback,
        scores: isCorrect ? CORRECT : PARTIAL[Math.min(partialIndex++, PARTIAL.length - 1)]
      };
    })
  };
}

function near(text, feedback) {
  return { text, feedback };
}

function plainChoice(text) {
  return text.replace(/^(Major|Blocker|Suggestion):\s*/, "");
}

function level(value) {
  const coreQuestions = [
    ...value.questions,
    ...(QUESTION_ADDITIONS[value.id] ?? []),
    ...(QUESTION_EXPANSIONS[value.id] ?? [])
  ].map((item) => question(value.topic, item));
  const bonusQuestion = question(value.topic, value.bonus);
  return {
    ...value,
    questions: coreQuestions,
    bonus: bonusQuestion,
    // Nine core reviews plus one dedicated drill keep practice coaching-rich
    // without changing curriculum mastery or assessment eligibility.
    practiceQuestions: [...coreQuestions.slice(0, 9), bonusQuestion]
  };
}

export const REVIEW_LEVELS = [
  level({
    id: 1,
    topic: "Python basics",
    shortTopic: "Basics",
    description: "Language behavior that quietly changes correctness.",
    difficulty: "Foundation",
    coach: {
      message: "Python rewards precise mental models. Small operators and defaults often carry more state than the code visually suggests.",
      thumbRules: [
        "Use equality for values and identity only for true singleton or object-identity checks.",
        "Treat None, zero, empty collections, and False as different domain values unless the contract combines them.",
        "Assume assignment shares a mutable object until you can point to the copy."
      ],
      identify: "Trace the code with equal-but-distinct values, zero, None, and two sequential calls. Ask what object is shared and when each expression executes.",
      fix: "Lead with the smallest concrete counterexample and the user-visible failure it causes. Request the narrow correctness fix, then separate optional refactoring from the blocking review."
    },
    questions: [
      {
        id: "basics-identity",
        title: "Identity is not equality",
        context: "A request may construct the status string dynamically from JSON input.",
        code: "def can_start(status):\n    return status is \"ready\"",
        question: "Which review protects the intended behavior?",
        hint: "Ask whether two equal strings must be the same object.",
        answer: "is compares object identity, not text. A JSON status can equal 'ready' without being the same object, so use ==.",
        distractors: [
          near("Major: normalize with casefold before comparing, because clients may send READY or Ready.", "Case normalization could be a separate product requirement, but it does not make identity comparison reliable."),
          near("Major: validate status against the allowed strings before this check, then retain the identity comparison.", "Validation narrows possible values but equal strings can still be different objects at runtime."),
          near("Suggestion: introduce a Status enum and keep using is so the comparison follows enum identity semantics.", "An enum could make identity valid, but it is a larger API migration than the value comparison this string contract requires.")
        ],
        correctIndex: 1,
        explanation: "The is operator compares object identity. String interning can make this pass locally, but an equal runtime string can still be a different object.",
        principle: "Use == when two values should be considered equal because their contents match. Use is only when the exact object matters, most commonly for singleton values such as None.",
        correctedCode: "def can_start(status):\n    return status == \"ready\""
      },
      {
        id: "basics-zero",
        title: "Zero is a real value",
        context: "Passing limit=0 intentionally requests no results.",
        code: "def list_orders(limit=None):\n    if not limit:\n        limit = 100\n    return query_orders(limit)",
        question: "What is the most important comment?",
        hint: "Compare None and 0 under Python truthiness.",
        answer: "if not limit treats 0 as missing and replaces it with 100. Default only when limit is None.",
        distractors: [
          near("Reject negative limits, but keep if not limit so both 0 and None are replaced by 100.", "Negative validation may be useful, but this still overwrites the explicitly valid zero value."),
          near("Major: change the condition to limit == 0 so zero receives the default while None reaches the query.", "This deliberately reverses the stated zero contract and also sends an unresolved None downstream."),
          near("Suggestion: make the signature limit=100 and remove the branch so every omitted value gets the default.", "That handles omission, but callers that explicitly pass None would now reach the query and change the existing API contract.")
        ],
        explanation: "if not limit is true for both None and 0. In this contract, None means the caller omitted the limit while 0 deliberately requests no rows, so only None should activate the default.",
        principle: "Use a specific sentinel such as None to mean 'not provided.' If 0, False, or an empty collection is valid input, a broad truthiness check will incorrectly treat that value as missing.",
        correctedCode: "def list_orders(limit=None):\n    if limit is None:\n        limit = 100\n    return query_orders(limit)"
      },
      {
        id: "basics-division",
        title: "The rounded-down average",
        context: "The dashboard receives non-empty samples and must display the exact floating-point average latency.",
        code: "def average_latency(samples):\n    return sum(samples) // len(samples)",
        question: "Which issue should be raised?",
        hint: "Python gives / and // different contracts.",
        answer: "// rounds a fractional average down. Use / so a value such as 10.5 stays 10.5 in the result.",
        distractors: [
          near("Major: switch the dashboard to median latency because a mean can hide a long-tail performance regression.", "Median may be valuable, but it is a different metric from the explicitly required arithmetic mean."),
          near("Major: cast len(samples) to float but keep floor division so Python promotes the final value.", "Floor division still floors when either operand is a float, returning values such as 10.0 rather than 10.5."),
          near("Suggestion: round the current result to two decimals so the dashboard shows a stable precision.", "Rounding after floor division cannot restore the fractional information that was already discarded.")
        ],
        correctIndex: 2,
        explanation: "Floor division drops the fractional component. Samples 10 and 11 return 10 instead of 10.5, systematically biasing the metric.",
        principle: "Choose an arithmetic operator by the result the function promises, not by the types of its inputs. In Python, / preserves a fractional quotient while // deliberately rounds it down.",
        correctedCode: "def average_latency(samples):\n    return sum(samples) / len(samples)"
      },
      {
        id: "basics-alias",
        title: "A copy that is not a copy",
        context: "The original defaults must remain unchanged after customization.",
        code: "def customize(defaults):\n    result = defaults\n    result[\"theme\"] = \"dark\"\n    return result",
        question: "What should block this helper?",
        hint: "Track whether result and defaults are different dictionaries.",
        answer: "result and defaults are one dictionary, so this changes caller data. Copy defaults before editing it.",
        distractors: [
          near("Major: replace item assignment with result.update(theme='dark') so the mutation is explicit at the call site.", "Update mutates the same aliased dictionary, so the caller-owned defaults still change."),
          near("Major: document that customize mutates its input and require callers to pass a disposable dictionary.", "That shifts a surprising ownership burden to every caller and contradicts the stated requirement to preserve defaults."),
          near("Suggestion: wrap result in MappingProxyType before returning so downstream code cannot mutate it again.", "A read-only return does not undo the mutation already applied to the caller's original dictionary.")
        ],
        correctIndex: 3,
        explanation: "Assignment creates another reference to the same dictionary, so mutating result also mutates the caller's defaults.",
        principle: "Assignment does not copy a list or dictionary; it creates another reference to the same object. If a function promises not to change caller-owned data, copy it before making any mutation.",
        correctedCode: "def customize(defaults):\n    result = defaults.copy()\n    result[\"theme\"] = \"dark\"\n    return result"
      }
    ],
    bonus: {
      id: "bonus-basics",
      title: "Bonus: preserving an empty list",
      context: "An empty list intentionally means an empty selection.",
      code: "def selection(items=None):\n    items = items or DEFAULT_ITEMS\n    return items",
      question: "Which input is accidentally replaced?",
      hint: "In a Boolean check, both None and an empty list count as false.",
      answer: "items or DEFAULT_ITEMS also replaces a valid empty list. Check items is None when only None means missing.",
      distractors: [
        near("Major: copy items with list(items) before applying the fallback so callers cannot mutate the returned selection.", "Copying an empty list still leaves it falsy, so the current fallback will continue to replace it."),
        near("Major: reject empty collections as invalid input and require callers to use None when they want no selection.", "That changes the stated API, where an empty collection deliberately represents an empty result."),
        near("Suggestion: replace or with a conditional expression based on len(items) to make the fallback explicit.", "A length check still treats the meaningful empty list as missing and also fails when items is None.")
      ],
      explanation: "The or fallback replaces a legitimate empty list. Only None represents absence here.",
      principle: "Python groups several values under 'falsy,' including 0, False, empty collections, and None. Test the exact missing value when those other values have different meanings in the function's contract.",
      correctedCode: "def selection(items=None):\n    return DEFAULT_ITEMS if items is None else items"
    }
  }),
  level({
    id: 2,
    topic: "Naming conventions",
    shortTopic: "Naming",
    description: "Names that expose intent, units, and safe usage.",
    difficulty: "Foundation",
    coach: {
      message: "A strong reviewer reads names as contracts. If the body forces you to reinterpret a name, callers will eventually get it wrong.",
      thumbRules: [
        "Boolean names should state the exact condition represented by True.",
        "Put units in names whenever APIs use different measurement systems.",
        "Name intermediate values for domain state, never merely for sequence position."
      ],
      identify: "Read the signature and variable names before reading the implementation. Look for inverted booleans, built-in shadowing, unitless numbers, and generic numbered data.",
      fix: "Block names that reverse a contract or conceal a dangerous unit boundary. Recommend positive booleans and domain-specific names, while keeping cosmetic vocabulary preferences non-blocking."
    },
    questions: [
      {
        id: "naming-builtins",
        title: "The hidden built-in",
        context: "The helper also converts generated aliases with Python's list constructor.",
        code: "def display_names(users):\n    list = [user.name for user in users if user.active]\n    aliases = list(generate_aliases(users))\n    return list + aliases",
        question: "Which naming issue blocks this helper?",
        hint: "Look for a name Python already provides.",
        answer: "The local list shadows Python's constructor and then gets called as a function. Rename it active_names.",
        distractors: [
          near("Major: import builtins and call builtins.list later so this local name cannot break constructor access.", "Qualification avoids one failure but leaves a vague, misleading local name and makes every later call compensate for it."),
          near("Suggestion: rename users to active_users because the comprehension filters out inactive accounts.", "The input still contains all users; this name would misdescribe it and leave list shadowing untouched."),
          near("Major: move the comprehension into a module constant so list no longer shadows the built-in inside this function.", "Moving request-derived work to module scope is incorrect and merely relocates the shadowing problem.")
        ],
        explanation: "The local list replaces access to Python's constructor in this scope, so the alias conversion raises TypeError. A domain name also communicates what the collection contains.",
        principle: "Do not reuse names such as list, dict, or id for ordinary variables because later code may need those built-ins. Name a collection after its contents, such as active_names, rather than only its container type.",
        correctedCode: "def display_names(users):\n    active_names = [user.name for user in users if user.active]\n    aliases = list(generate_aliases(users))\n    return active_names + aliases"
      },
      {
        id: "naming-boolean",
        title: "The backwards boolean",
        context: "Callers use this result to decide whether an account may sign in.",
        code: "def is_disabled(account):\n    return account.active and not account.suspended",
        question: "What makes this dangerous?",
        hint: "Read the name and expression as one sentence.",
        answer: "is_disabled returns True for an eligible account. Rename it can_sign_in or reverse the condition.",
        distractors: [
          near("Major: wrap the expression in bool() so is_disabled always returns an actual boolean instead of a truthy value.", "Type normalization cannot reconcile a name that means the opposite of its returned boolean."),
          near("Major: keep this helper but require every caller to use if not is_disabled(account) before sign-in.", "That makes current call sites work by spreading the inverted meaning instead of repairing the misleading contract."),
          near("Suggestion: rename the active field to enabled so the expression reads account.enabled and not suspended.", "The field may become clearer, but the function name would still describe the opposite of the expression.")
        ],
        correctIndex: 1,
        explanation: "The name promises True for disabled accounts, while the expression returns True for active accounts. Callers can invert authorization behavior.",
        principle: "A Boolean name should let a caller read an if statement as a true sentence. Check that the condition producing True describes the same fact as the function or variable name, especially when negatives are involved.",
        correctedCode: "def can_sign_in(account):\n    return account.active and not account.suspended"
      },
      {
        id: "naming-units",
        title: "Units hidden in a name",
        context: "Configuration supplies milliseconds; the client expects seconds.",
        code: "def call_service(timeout):\n    return client.get(\"/health\", timeout=timeout)\n\ncall_service(config.timeout_ms)",
        question: "What should be explicit?",
        hint: "The same number means different waits in different units.",
        answer: "timeout mixes milliseconds with seconds. Name both units and convert explicitly before the call.",
        distractors: [
          near("Major: clamp timeout to a maximum of 30 before calling the client so a value of 5000 cannot hang indefinitely.", "Clamping limits damage but silently turns a requested five seconds into thirty and leaves the unit contract ambiguous."),
          near("Major: divide config.timeout_ms by 1000 in this caller, but keep the helper parameter named timeout.", "This caller becomes correct, yet the generic helper remains unsafe for every future caller at the same boundary."),
          near("Suggestion: add a type annotation timeout: int because integer values make the expected unit unambiguous.", "A numeric type cannot distinguish milliseconds from seconds; both are integers.")
        ],
        correctIndex: 2,
        explanation: "The parameter can turn a five-second budget into five thousand seconds because its unit is hidden.",
        principle: "A numeric type cannot tell readers whether a duration is in milliseconds, seconds, or minutes. Put the unit in the name and convert at the boundary where one API's unit changes to another.",
        correctedCode: "def call_service(timeout_ms):\n    timeout_seconds = timeout_ms / 1000\n    return client.get(\"/health\", timeout=timeout_seconds)"
      },
      {
        id: "naming-domain",
        title: "Everything is data",
        context: "Responders need to trace invoice transformations.",
        code: "def build_invoice(data):\n    data2 = normalize(data)\n    data3 = calculate_tax(data2)\n    return render(data3)",
        question: "Which comment improves maintainability?",
        hint: "Imagine a log line naming only data2.",
        answer: "data2 and data3 hide which transformations ran. Rename them normalized_order and taxed_invoice clearly.",
        distractors: [
          near("Major: nest render(calculate_tax(normalize(data))) so there are no ambiguous intermediate variables to inspect.", "Nesting removes the names but also removes useful inspection points during the incidents described in the context."),
          near("Suggestion: retain data2 and data3 but add end-of-line comments saying normalized and taxed.", "Comments can drift while the poor names remain present in logs, traces, and debugger views."),
          near("Major: introduce a PipelineStep class for every transformation so state is represented by a distinct Python type.", "Types can model complex states, but this is disproportionate when precise domain names solve the stated diagnosis problem.")
        ],
        correctIndex: 3,
        explanation: "Numbered generic names hide how each value changed. Domain names make the pipeline self-describing.",
        principle: "An intermediate variable should describe what the value represents after that step, not where it appears in a sequence. Meaningful names make transformation order and accidental misuse visible during review.",
        correctedCode: "def build_invoice(order):\n    normalized_order = normalize(order)\n    taxed_invoice = calculate_tax(normalized_order)\n    return render(taxed_invoice)"
      }
    ],
    bonus: {
      id: "bonus-naming",
      title: "Bonus: the unlabeled duration",
      context: "Two third-party clients accept only numeric durations: one interprets them as seconds and the other as milliseconds.",
      code: "delay = 5000\nseconds_client.wait(delay)\nmillis_client.wait(delay)",
      question: "What should the boundary reveal?",
      hint: "The number carries no unit.",
      answer: "delay hides its unit. Name the source unit and convert explicitly for each client's contract.",
      distractors: [
        near("Major: validate that delay is positive before either client call so invalid durations fail at the shared boundary.", "Range validation is useful but cannot tell either client whether the valid number is milliseconds or seconds."),
        near("Major: standardize both clients on seconds by changing the milliseconds client wrapper in the same release.", "A shared unit is a good longer-term design, but the existing client contract still needs an explicit safe migration and conversion."),
        near("Suggestion: pass a timedelta to both clients so their numeric APIs infer the required unit from the object.", "These APIs accept only numbers, so neither can infer a unit from a timedelta. The conversion must be explicit at each boundary.")
      ],
      correctIndex: 1,
      explanation: "A unitless name lets clients interpret the same number differently.",
      principle: "When two APIs use different units, a generic numeric name invites a correct-looking but dangerous call. Keep one clearly named source unit and make every conversion visible at the receiving boundary.",
      correctedCode: "delay_ms = 5000\nseconds_client.wait(delay_ms / 1000)\nmillis_client.wait(delay_ms)"
    }
  }),
  level({
    id: 3,
    topic: "Loops and boundaries",
    shortTopic: "Loops",
    description: "Iteration correctness at edges and under mutation.",
    difficulty: "Foundation+",
    coach: {
      message: "Loop review is proof work: establish where iteration starts, how it advances, and exactly why it terminates.",
      thumbRules: [
        "Always trace zero, one, and two elements before trusting a boundary.",
        "Every continuation loop needs visible progress in the same unit as its stop condition.",
        "Do not structurally mutate the collection currently being traversed."
      ],
      identify: "Write down the first visited value, final visited value, and state change per iteration. Then test adjacent matches and repeated pages.",
      fix: "Show the failing zero-, one-, or adjacent-item trace in the review. Ask for direct iteration, stable traversal, or explicit progress, and call out duplicate or missing side effects first."
    },
    questions: [
      {
        id: "loops-last-item",
        title: "The missing final user",
        context: "A nightly job must notify every user.",
        code: "def notify_all(users):\n    for index in range(len(users) - 1):\n        send_notice(users[index])",
        question: "What is the highest-value review?",
        hint: "Trace zero, one, and two users.",
        answer: "range skips the last user. Iterate directly over all users so every user receives a notice.",
        distractors: [
          near("Major: keep the indexed loop but call send_notice(users[-1]) once more after it completes.", "This patches the visible omission with a special case, but duplicates the only user and still fails on an empty list."),
          near("Major: change the stop to max(0, len(users) - 1) so empty and one-user inputs have valid bounds.", "The expression avoids a negative stop but still intentionally excludes the final user for every non-empty input."),
          near("Suggestion: enumerate users[:-1] so the loop receives both an index and a user without repeated lookups.", "The slice makes the exclusion clearer but still drops the exact final user that the job must notify.")
        ],
        correctIndex: 1,
        explanation: "The range stops before the last valid index, and a one-user list executes no iterations.",
        principle: "Iterate directly over collection values when the loop does not use their positions. This removes manual index boundaries, which are a common source of skipped first or last elements.",
        correctedCode: "def notify_all(users):\n    for user in users:\n        send_notice(user)"
      },
      {
        id: "loops-mutation",
        title: "Removing while walking",
        context: "Every expired token must be removed.",
        code: "def remove_expired(tokens):\n    for token in tokens:\n        if token.expired:\n            tokens.remove(token)",
        question: "Which failure should be flagged?",
        hint: "What moves into the current index after removal?",
        answer: "Removing an item shifts the list under its iterator and can skip the next token. Build a filtered list instead.",
        distractors: [
          near("Major: iterate with enumerate and decrement the local index after each removal so the next token is revisited.", "Changing the local index does not change the list iterator's internal position, so adjacent matches can still be skipped."),
          near("Major: collect expired indexes and delete them from lowest to highest after the scan.", "Deleting lower indexes first shifts every later index; deletion would need reverse ordering, which this proposal omits."),
          near("Suggestion: iterate over range(len(tokens)) and remove tokens[index]; fixed numeric indexes prevent the list iterator from skipping.", "Removing an element shifts every later numeric index, so the forward range can skip an adjacent expired token or exceed the shortened list.")
        ],
        explanation: "Removing shifts later elements while the iterator advances, so adjacent expired tokens can be skipped.",
        principle: "Do not add or remove elements from a collection while an iterator is walking that same structure. Separate selection from mutation so the iterator sees a stable sequence and every item is evaluated once.",
        correctedCode: "def remove_expired(tokens):\n    tokens[:] = [token for token in tokens if not token.expired]"
      },
      {
        id: "loops-pagination",
        title: "The cursor that never moves",
        context: "The API returns has_more until given its returned cursor.",
        code: "cursor = None\nwhile True:\n    page = api.list_orders(cursor=cursor)\n    save(page.orders)\n    if not page.has_more:\n        break",
        question: "What blocks release?",
        hint: "Find every assignment to cursor.",
        answer: "cursor never changes, so page one repeats forever. Before another iteration, set it to page.next_cursor.",
        distractors: [
          near("Major: cap the loop at 1,000 pages and alert when the cap is reached so the worker eventually terminates.", "A safety cap limits runtime but still repeats page one, duplicates writes, and never retrieves the missing pages."),
          near("Major: make save idempotent by order ID so repeated first-page writes cannot create duplicate records.", "Idempotent writes reduce one symptom, but the worker still loops forever and never processes later pages."),
          near("Suggestion: break when page.orders is empty instead of relying only on the has_more field.", "An empty-page guard may be useful defensively, but valid non-empty first pages will continue repeating because cursor never advances.")
        ],
        correctIndex: 2,
        explanation: "The cursor remains None, causing endless page-one reads and repeated side effects.",
        principle: "A continuation loop must change the state used by its next request and eventually reach its stopping condition. For pagination, verify both cursor advancement and behavior on the final or empty page.",
        correctedCode: "cursor = None\nwhile True:\n    page = api.list_orders(cursor=cursor)\n    save(page.orders)\n    if not page.has_more:\n        break\n    cursor = page.next_cursor"
      },
      {
        id: "loops-pairs",
        title: "Self-comparisons and duplicates",
        context: "Each pair of distinct input positions should be compared exactly once; service IDs may temporarily collide during migrations.",
        code: "for i in range(len(services)):\n    for j in range(len(services)):\n        compare(services[i], services[j])",
        question: "Which bounds match the requirement?",
        hint: "Earlier pairs are already complete.",
        answer: "Both loops start at zero, producing self-pairs and A-B plus B-A. Start the inner loop at i + 1.",
        distractors: [
          near("Major: retain both full loops but skip when services[i].id >= services[j].id to remove self and reverse pairs.", "Colliding IDs skip distinct input positions, and even globally unique IDs would retain an unnecessary n-squared scan."),
          near("Major: add each result to a set keyed by the two sorted service IDs so duplicate comparisons are discarded.", "This deduplicates output only after performing both expensive comparisons and still executes self-comparisons."),
          near("Suggestion: skip i == j and let compare cache the reverse result when it sees the same pair again.", "This avoids self-work but relies on hidden caching and still schedules every distinct pair twice.")
        ],
        correctIndex: 3,
        explanation: "The full loops produce self-pairs and both position orders. Starting the inner index at i + 1 visits each pair of distinct positions once.",
        principle: "When generating unique unordered pairs, encode the requirement in the loop boundaries instead of removing duplicates afterward. The second index should begin immediately after the first index.",
        correctedCode: "for i in range(len(services)):\n    for j in range(i + 1, len(services)):\n        compare(services[i], services[j])"
      }
    ],
    bonus: {
      id: "bonus-loops",
      title: "Bonus: overlapping batches",
      context: "Each batch should advance by its actual size.",
      code: "offset = 0\nwhile offset < total:\n    batch = load(offset, size=100)\n    process(batch)\n    offset += 1",
      question: "Why is progress wrong?",
      hint: "Compare the increment with consumed items.",
      answer: "Each batch is consumed, but offset moves by one. Advance by len(batch), and fail if a batch is unexpectedly empty before total.",
      distractors: [
        near("Major: keep offset += 1 but reduce the requested batch size to one so offset and consumption use the same unit.", "That becomes correct but turns efficient batching into one API call per item, creating avoidable latency and load."),
        near("Major: advance by the configured size of 100 after every call, regardless of the number of records returned.", "Fixed increments can skip records when the final or throttled page contains fewer items than requested."),
        near("Suggestion: derive total from len(batch) inside the loop so the termination bound always reflects the current page.", "That replaces the dataset total with page size and can terminate early without processing the remaining records.")
      ],
      correctIndex: 2,
      explanation: "The loop consumes up to one hundred items but advances one, heavily overlapping batches. An empty response before the declared total is an invariant failure, not successful completion.",
      principle: "Update loop progress in the same unit as the work just consumed. For offset pagination, advance by the actual batch length and fail visibly if the source stops making progress before its declared total.",
      correctedCode: "offset = 0\nwhile offset < total:\n    batch = load(offset, size=100)\n    if not batch:\n        raise EmptyBatchError(offset, expected_total=total)\n    process(batch)\n    offset += len(batch)"
    }
  }),
  level({
    id: 4,
    topic: "Functions and state",
    shortTopic: "State",
    description: "Ownership, defaults, and hidden side effects.",
    difficulty: "Intermediate",
    coach: {
      message: "State bugs appear when ownership is implicit. Review every mutable value by asking who created it, who may change it, and how long it lives.",
      thumbRules: [
        "Mutable defaults live across calls because defaults are evaluated at definition time.",
        "Transformation-style functions should not silently mutate caller-owned input.",
        "Cache identity must contain every input dimension that changes the result."
      ],
      identify: "Trace two calls, two tenants, and one caller that reuses its input. Mark globals, defaults, in-place methods, and cache keys.",
      fix: "Prioritize cross-request leakage, tenant isolation, and caller-data corruption over style concerns. Make ownership explicit with fresh defaults, narrow copies, local state, and complete cache keys."
    },
    questions: [
      {
        id: "state-default-list",
        title: "The list that remembers",
        context: "Every call expects a fresh tag list.",
        code: "def add_tag(tag, tags=[]):\n    tags.append(tag)\n    return tags",
        question: "Which comment blocks this?",
        hint: "When is the default list created?",
        answer: "The default list is shared across calls. Use None and allocate a fresh list when omitted.",
        distractors: [
          near("Major: call tags.clear() before appending so stale values from earlier calls cannot remain in the shared list.", "Clearing also destroys a list explicitly supplied by the caller and does not repair the shared-default ownership contract."),
          near("Major: protect the append with a process-wide lock so concurrent requests cannot modify the default together.", "A lock may serialize mutations, but sequential requests still share and inherit the same list state."),
          near("Suggestion: copy tags only before returning so callers cannot mutate the list stored by the helper.", "The shared default has already accumulated cross-call data before the return copy is created.")
        ],
        explanation: "Python creates the list once at function definition. Calls that omit tags then share state.",
        principle: "Never use a mutable list, dictionary, or set as a function default unless sharing it is intentional. Use an immutable sentinel such as None and allocate a fresh object inside the function.",
        correctedCode: "def add_tag(tag, tags=None):\n    tags = [] if tags is None else tags\n    tags.append(tag)\n    return tags"
      },
      {
        id: "state-sort",
        title: "The surprising sort",
        context: "Callers reuse the original task order.",
        code: "def sorted_tasks(tasks):\n    tasks.sort(key=lambda task: task.priority)\n    return tasks",
        question: "What violates the implied contract?",
        hint: "Compare sort with sorted.",
        answer: "sort changes the caller's list in place. Return sorted(tasks, ...) to preserve its original task order.",
        distractors: [
          near("Major: sort in place for speed, then return tasks.copy() so callers receive a separate sorted result.", "The returned value is separate, but the original caller-owned list was already reordered by sort."),
          near("Major: document the mutation in the docstring and require callers to copy their list before invoking sorted_tasks.", "That contradicts the transformation-style public contract and spreads defensive copying across every caller."),
          near("Suggestion: move sort into a private helper named _sort_tasks_in_place while keeping sorted_tasks as a wrapper.", "A private helper does not undo the mutation unless the public wrapper first copies the caller's input.")
        ],
        correctIndex: 1,
        explanation: "The transformation-style name hides that list.sort mutates the caller's collection.",
        principle: "A function's name and contract should make mutation obvious. If the name suggests a computed result, return a new value; if mutation is intentional, state that behavior clearly in the API.",
        correctedCode: "def sorted_tasks(tasks):\n    return sorted(tasks, key=lambda task: task.priority)"
      },
      {
        id: "state-tenant-cache",
        title: "The cross-tenant cache",
        context: "User IDs are unique only within a tenant.",
        code: "profile_cache = {}\n\ndef profile(tenant_id, user_id):\n    if user_id not in profile_cache:\n        profile_cache[user_id] = load(tenant_id, user_id)\n    return profile_cache[user_id]",
        question: "Which bug has the largest blast radius?",
        hint: "What uniquely identifies a profile?",
        answer: "Two tenants can share a user_id and cache entry. Key the cache by the pair tenant_id and user_id.",
        distractors: [
          near("Major: add a short TTL so a profile from the wrong tenant can remain visible for only a limited time.", "Expiry shortens the disclosure window but does not stop tenant key collisions from occurring."),
          near("Major: hash user_id before using it as the cache key so equal raw IDs are not exposed in process memory.", "Equal user IDs hash to the same value, so tenant collisions and disclosure remain unchanged."),
          near("Suggestion: clear the entire cache whenever a request arrives for a different tenant than the previous request.", "This is race-prone under concurrency, destroys cache value, and still does not encode tenant identity in each key.")
        ],
        correctIndex: 2,
        explanation: "Equal user IDs collide, potentially disclosing one tenant's profile to another.",
        principle: "A cache key must include every input that can change the returned value. Leaving out tenant, locale, permissions, or another result-shaping dimension can return valid data to the wrong context.",
        correctedCode: "def profile(tenant_id, user_id):\n    key = (tenant_id, user_id)\n    if key not in profile_cache:\n        profile_cache[key] = load(tenant_id, user_id)\n    return profile_cache[key]"
      },
      {
        id: "state-time-default",
        title: "A timestamp frozen in time",
        context: "Each audit event should record its creation moment.",
        code: "def audit_event(message, created_at=datetime.now()):\n    return {\"message\": message, \"created_at\": created_at}",
        question: "What happens in a long-running process?",
        hint: "When does the default expression execute?",
        answer: "datetime.now() runs once when the function is defined. Use None and compute the current time inside it.",
        distractors: [
          near("Major: make the default timezone-aware with datetime.now(timezone.utc) so audit ordering is stable across regions.", "Timezone awareness is valuable, but the expression would still run only once when the function is defined."),
          near("Major: call created_at.replace(microsecond=0) before returning so equivalent events share a stable timestamp.", "Precision normalization cannot repair a value that is stale for the lifetime of the process."),
          near("Suggestion: accept a callable default such as created_at=datetime.now and invoke it only when serializing the event.", "A callable can defer evaluation, but this proposal also calls explicitly supplied datetime values and creates an inconsistent parameter type.")
        ],
        correctIndex: 3,
        explanation: "Later events reuse the timestamp created when Python defined the function.",
        principle: "Default argument expressions are evaluated once at function definition time. Values that must be fresh for every call, such as timestamps or generated identifiers, belong inside the function body.",
        correctedCode: "def audit_event(message, created_at=None):\n    if created_at is None:\n        created_at = datetime.now()\n    return {\"message\": message, \"created_at\": created_at}"
      }
    ],
    bonus: {
      id: "bonus-state",
      title: "Bonus: hidden dictionary mutation",
      context: "The caller reuses the payload.",
      code: "def token_from(payload):\n    return payload.pop(\"token\")",
      question: "What side effect is hidden?",
      hint: "Pop both reads and removes.",
      answer: "pop removes token from caller data. Read it directly unless this function promises consumption.",
      distractors: [
        near("Major: copy the payload after pop and return both the copied dictionary and token so the caller can continue using it.", "The original caller-owned payload is already missing the token before that copy is made."),
        near("Major: replace pop with payload.get('token') so missing tokens return None instead of raising an exception.", "Get avoids mutation but silently changes the missing-token contract; direct indexing preserves the existing failure while avoiding deletion."),
        near("Suggestion: reinsert the token into payload immediately after pop so external behavior remains unchanged.", "Remove-and-restore adds failure windows and unnecessary mutation when a direct read expresses the intent safely.")
      ],
      correctIndex: 3,
      explanation: "The accessor-shaped function silently removes a key from caller state.",
      principle: "A function that sounds like it reads a value should not silently remove or change caller-owned data. Use non-mutating access, or make destructive behavior explicit in both the name and documentation.",
      correctedCode: "def token_from(payload):\n    return payload[\"token\"]"
    }
  }),
  level({
    id: 5,
    topic: "Error handling",
    shortTopic: "Errors",
    description: "Failures that remain visible, classified, and recoverable.",
    difficulty: "Checkpoint",
    checkpoint: true,
    coach: {
      message: "Reliable error handling preserves meaning. The reviewer decides which failures are expected, retryable, terminal, and safe to translate.",
      thumbRules: [
        "Never convert a required failure into valid-looking fallback data.",
        "Retry only classified transient errors and always define terminal behavior.",
        "Add domain context while preserving the original cause."
      ],
      identify: "Inspect broad except clauses, returns in finally, unbounded retry categories, and replacement exceptions that omit identifiers.",
      fix: "Start with the operational consequence: false success, retry amplification, or lost diagnosis. Catch narrowly, preserve causes, define terminal behavior, and make cleanup unable to erase the primary failure."
    },
    questions: [
      {
        id: "errors-swallow",
        title: "The silent configuration",
        context: "Billing configuration failures must stop startup.",
        code: "def load_config(path):\n    try:\n        with open(path) as file:\n            return json.load(file)\n    except Exception:\n        return {}",
        question: "Which review protects production?",
        hint: "What do callers see after every exception?",
        answer: "Catching Exception turns missing files, invalid JSON, and code defects into valid-looking empty data. Catch expected errors and fail with context.",
        distractors: [
          near("Major: log the complete exception and continue returning an empty dictionary so startup remains available and diagnosable.", "Logging improves evidence but still violates the explicit requirement to refuse startup with invalid billing configuration."),
          near("Major: catch only OSError and JSONDecodeError but convert both to an empty dictionary for callers to validate later.", "Narrow catching avoids hiding programmer bugs, yet it still turns required configuration failures into valid-looking data."),
          near("Suggestion: return None instead of an empty dictionary so callers can distinguish a load failure from valid configuration.", "A sentinel is clearer, but relying on every caller to remember validation weakens the required fail-fast startup boundary.")
        ],
        correctIndex: 2,
        explanation: "Missing files, malformed JSON, and programmer errors all become valid-looking empty configuration.",
        principle: "Catch an exception only when this layer can recover or translate it meaningfully. Broad catches hide unexpected defects and can turn failure into normal-looking data that breaks the system later.",
        correctedCode: "def load_config(path):\n    try:\n        with open(path) as file:\n            return json.load(file)\n    except (OSError, json.JSONDecodeError) as error:\n        raise ConfigError(path) from error"
      },
      {
        id: "errors-retry-all",
        title: "Every error is retryable",
        context: "Invalid addresses are permanent; timeouts are transient.",
        code: "def send_with_retry(message):\n    for attempt in range(5):\n        try:\n            return provider.send(message)\n        except Exception:\n            time.sleep(2 ** attempt)",
        question: "What should be required?",
        hint: "Separate permanent and transient failure.",
        answer: "Retry transient provider failures only. Fail on permanent errors and raise the latest failed attempt.",
        distractors: [
          near("Major: add random jitter and a maximum delay to the existing backoff while continuing to retry every provider exception.", "Jitter helps synchronized transient retries, but it does not make permanent errors or programming failures retryable."),
          near("Major: catch the provider's common base exception rather than Exception and retry every subtype five times.", "The provider hierarchy can still contain permanent validation and authorization failures that need immediate handling."),
          near("Suggestion: enforce a total retry time budget so permanent failures stop consuming the worker after thirty seconds.", "A time budget bounds damage, but the policy still retries known permanent failures and silently loses the terminal error.")
        ],
        explanation: "Retrying every exception wastes capacity on permanent failures, hides bugs, and swallows the final failure.",
        principle: "Retry only a classified failure that is likely to change on a later attempt. Always set an attempt or time limit, add appropriate backoff, and surface the final error instead of hiding it.",
        correctedCode: "def send_with_retry(message):\n    for attempt in range(5):\n        try:\n            return provider.send(message)\n        except TransientProviderError:\n            if attempt == 4:\n                raise\n            time.sleep(2 ** attempt)"
      },
      {
        id: "errors-finally-return",
        title: "The exception that disappears",
        context: "Processing failures must reach the queue.",
        code: "def process(job):\n    try:\n        execute(job)\n    finally:\n        return \"finished\"",
        question: "Which behavior is hidden?",
        hint: "Return in finally runs during propagation.",
        answer: "return in finally hides execute failures and reports success. Use finally only for cleanup; return afterward.",
        distractors: [
          near("Major: capture any execute exception in a local variable, return finished from finally, and log the captured value afterward.", "The return still suppresses propagation, and code after the finally return is unreachable to the caller."),
          near("Major: move return finished into an except block so successful work returns None and failed work returns a status.", "This still converts the failures that must reach the queue into normal return values and reverses the success contract."),
          near("Suggestion: add an else block that returns finished when execute succeeds while leaving the current finally return in place.", "The finally return overrides returns from else and continues to suppress exceptions from the protected work.")
        ],
        correctIndex: 1,
        explanation: "The return suppresses any execute exception, so the queue marks a failed job successful.",
        principle: "A finally block runs whether the protected code succeeds or fails, which makes it suitable for cleanup. Do not return or raise a new unrelated error there if doing so would replace the original result or failure.",
        correctedCode: "def process(job):\n    execute(job)\n    return \"finished\""
      },
      {
        id: "errors-context",
        title: "Context lost at the boundary",
        context: "Callers require a stable OrderSaveError, while responders need the order ID and underlying DatabaseError.",
        code: "try:\n    repository.save(order)\nexcept DatabaseError:\n    raise RuntimeError(\"save failed\")",
        question: "How should the boundary preserve both contracts?",
        hint: "Python can chain a domain error to its cause.",
        answer: "Raise OrderSaveError with the order ID and chain the caught DatabaseError using raise ... from error.",
        distractors: [
          near("Major: log the order ID with logger.exception and then raise the current RuntimeError without explicit chaining.", "The log contains evidence, but callers still receive a generic contract and the causal relationship depends on separate log correlation."),
          near("Major: use bare raise to preserve the exact DatabaseError and attach order ID only in a structured log field.", "This preserves the cause but does not establish the useful domain-level exception contract requested at this boundary."),
          near("Suggestion: include repr(order) in the RuntimeError message so responders receive every available field.", "Embedding the whole order risks sensitive data exposure and still omits explicit typed chaining.")
        ],
        correctIndex: 3,
        explanation: "Explicit translation gives callers the required domain type, adds the order ID, and retains the database failure as its cause.",
        principle: "Translate low-level exceptions at a layer boundary when callers need domain meaning, but keep the original exception as the cause. The resulting error should explain both what operation failed and why.",
        correctedCode: "try:\n    repository.save(order)\nexcept DatabaseError as error:\n    raise OrderSaveError(order.id) from error"
      }
    ],
    bonus: {
      id: "bonus-errors",
      title: "Bonus: cleanup replaces failure",
      context: "The original upload failure is needed for diagnosis.",
      code: "try:\n    upload(file)\nfinally:\n    connection.close()  # can raise",
      question: "Which failure can be masked?",
      hint: "What if upload and close both raise?",
      answer: "If upload and close both fail, close can replace the upload error. Preserve upload as primary and report the cleanup failure separately.",
      distractors: [
        near("Major: catch and log every close exception, then always report the upload operation's result unchanged.", "If upload succeeds but close fails, this policy reports false success and hides a resource failure that has no primary upload exception."),
        near("Major: move close into an else block so it runs only after successful uploads and can never replace an upload exception.", "Failed uploads would then skip cleanup entirely, leaking the connection on the path that most needs reliable release."),
        near("Suggestion: retry close in the finally block until it succeeds before allowing any upload exception to propagate.", "Unbounded cleanup retries can hang the worker and still obscure both failures; the resource abstraction needs bounded, explicit semantics.")
      ],
      explanation: "An exception raised by close during finally replaces the active upload exception unless the cleanup path preserves it deliberately.",
      principle: "Cleanup is necessary on both success and failure, but its own error must not silently replace the failure that triggered cleanup. Preserve the primary exception and attach or log cleanup evidence; if cleanup alone fails, propagate it.",
      correctedCode: "try:\n    upload(file)\nexcept BaseException:\n    try:\n        connection.close()\n    except BaseException:\n        logger.exception(\n            \"connection.close failed after upload failure\"\n        )\n    raise\nelse:\n    connection.close()"
    }
  }),
  level({
    id: 6,
    topic: "Test design",
    shortTopic: "Tests",
    description: "Tests that prove contracts rather than implementations.",
    difficulty: "Intermediate",
    coach: {
      message: "A valuable test fails when user-visible behavior is wrong and survives when harmless implementation details change.",
      thumbRules: [
        "Assert exact contractual outcomes rather than truthiness or existence alone.",
        "Authorization needs denied-path tests, especially for other authenticated users.",
        "Control clocks, sleepers, randomness, and networks at explicit boundaries."
      ],
      identify: "List wrong implementations that could still pass. Flag private-method assertions, happy-path-only security tests, and real waiting.",
      fix: "Prioritize money, authorization, durability, and duplicate-side-effect contracts. Demonstrate the wrong implementation that still passes, then request exact outcomes and controlled external boundaries."
    },
    questions: [
      {
        id: "tests-truthy",
        title: "A test that proves too little",
        context: "Paid active users must receive exactly a 20% discount; all others receive 0%.",
        code: "def test_paid_user_gets_discount():\n    user = User(active=True, plan=\"paid\")\n    discount = calculate_discount(user)\n    assert discount",
        question: "What should the reviewer change?",
        hint: "List incorrect values that are still truthy.",
        answer: "assert discount accepts any non-zero value. Assert exactly 20% and include a test where a 0% result is valid.",
        distractors: [
          near("Major: replace assert discount with assert discount > 0 so the test documents that paid users receive a positive benefit.", "A positive check still accepts 1%, 100%, and other values that violate the exact twenty-percent contract."),
          near("Major: snapshot the entire User object after calculation so any future discount-related mutation becomes visible.", "The contract concerns the returned percentage, and a broad object snapshot can miss it while coupling to unrelated fields."),
          near("Suggestion: parameterize this test across paid plan names while retaining the same truthy assertion for each case.", "More inputs do not compensate for an assertion that accepts materially incorrect outputs.")
        ],
        correctIndex: 3,
        explanation: "The assertion accepts 1, -1, or 100. Exact positive and negative cases prove the business contract.",
        principle: "A useful assertion should reject every result that violates the behavior being tested, not merely confirm that some value exists. Prefer exact outputs or explicit properties that define the contract.",
        correctedCode: "def test_discount_contract():\n    paid = User(active=True, plan=\"paid\")\n    free = User(active=True, plan=\"free\")\n    inactive = User(active=False, plan=\"paid\")\n    assert calculate_discount(paid) == 0.20\n    assert calculate_discount(free) == 0\n    assert calculate_discount(inactive) == 0"
      },
      {
        id: "tests-authorization",
        title: "Only the happy path",
        context: "Only account owners may download an invoice.",
        code: "def test_owner_can_download(client, owner, invoice):\n    response = client.get(f\"/invoices/{invoice.id}\", user=owner)\n    assert response.status_code == 200",
        question: "Which missing test carries most risk?",
        hint: "Authorization risk often sits in who must be denied.",
        answer: "The test never tries an authenticated non-owner. Add that request and verify denial with no invoice data.",
        distractors: [
          near("Major: add an anonymous-user test that expects 401 before adding any more owner scenarios.", "Anonymous denial is useful, but the highest-risk gap is horizontal access by another authenticated account."),
          near("Major: mock the authorization helper and assert it is called once with the owner and invoice identifiers.", "That proves wiring to a mock, not that a non-owner is actually denied without data disclosure."),
          near("Suggestion: return 404 for all unauthorized requests and assert that status in the existing owner test.", "The owner must still receive 200, and choosing a denial status does not create the missing non-owner case.")
        ],
        explanation: "The happy path does not prove isolation. Another authenticated user must be denied without leaked invoice data.",
        principle: "Authorization is defined by both who is allowed and who must be denied. Test a realistic authenticated user outside the ownership boundary, and confirm that sensitive data is absent from the response.",
        correctedCode: "def test_non_owner_cannot_download(client, other_user, invoice):\n    response = client.get(f\"/invoices/{invoice.id}\", user=other_user)\n    assert response.status_code == 403\n    assert invoice.number not in response.text"
      },
      {
        id: "tests-implementation",
        title: "Testing the wiring diagram",
        context: "Checkout must confirm an order and send one receipt.",
        code: "def test_checkout(mocker, service):\n    save = mocker.patch.object(service, \"_save\")\n    email = mocker.patch.object(service, \"_email\")\n    service.checkout(CART)\n    save.assert_called_once()\n    email.assert_called_once()",
        question: "Why is this expensive to maintain?",
        hint: "Would a safe internal refactor break it?",
        answer: "Private-call assertions make refactoring fail the test. Assert a confirmed order and exactly one receipt instead.",
        distractors: [
          near("Major: keep the private mocks but allow either call order so persistence and email internals can be refactored independently.", "Relaxing order reduces one coupling while the test still verifies private calls instead of the public outcomes."),
          near("Major: replace every mock with the real database and mail provider so the test covers the complete production integration.", "That may belong in a smaller integration suite, but it makes this test slow and externally fragile without focusing the contract."),
          near("Suggestion: assert that checkout returns a non-None value in addition to the existing private call assertions.", "A non-None value still does not prove a confirmed order, durable persistence, or exactly one receipt.")
        ],
        correctIndex: 2,
        explanation: "The test couples to private methods. A safe refactor can break it without a user-visible regression.",
        principle: "Tests should protect behavior that callers or users can observe, rather than one internal sequence of helper calls. Mock slow or external boundaries, but let harmless implementation details remain refactorable.",
        correctedCode: "def test_checkout(repo, outbox, service):\n    order = service.checkout(CART)\n    assert order.status == \"confirmed\"\n    assert repo.saved(order.id)\n    assert outbox.receipts_for(order.id) == 1"
      },
      {
        id: "tests-time",
        title: "A five-second unit test",
        context: "Retry delay is five seconds; tests must be fast and deterministic.",
        code: "def test_retry_waits():\n    started = time.time()\n    call_with_retry()\n    assert time.time() - started >= 5",
        question: "What is the strongest improvement?",
        hint: "Separate retry policy from the wall clock.",
        answer: "Do not wait five real seconds. Inject sleep or a clock and assert the requested delay directly.",
        distractors: [
          near("Major: widen the assertion tolerance to four through seven seconds so scheduler delays do not make the wall-clock test flaky.", "A tolerance reduces false failures but keeps every unit-test run slow and dependent on real scheduling."),
          near("Major: monkeypatch time.time with a deterministic sequence while leaving the production sleep call unchanged.", "The assertion becomes deterministic, but the test still blocks for five real seconds."),
          near("Suggestion: patch sleep to return immediately and assert only that the provider was called twice.", "This speeds the test but no longer proves that retry requested the required five-second delay.")
        ],
        explanation: "The test is slow and scheduling-sensitive. An injected sleeper verifies the exact policy instantly.",
        principle: "Unit tests should control time through an injected clock, sleeper, or scheduler rather than the wall clock. This keeps the test fast and deterministic while still proving the requested timing behavior.",
        correctedCode: "def test_retry_waits(fake_sleep):\n    call_with_retry(sleep=fake_sleep)\n    assert fake_sleep.calls == [5]"
      }
    ],
    bonus: {
      id: "bonus-tests",
      title: "Bonus: status without behavior",
      context: "The endpoint must return the new resource ID.",
      code: "response = client.post(\"/widgets\", json=VALID_WIDGET)\nassert response.status_code == 201",
      question: "Which assertion proves the missing contract?",
      hint: "A correct status can accompany a broken body.",
      answer: "A 201 alone proves neither the returned widget ID nor saved data. Assert both the response ID and persisted widget.",
      distractors: [
        near("Major: assert the Location response header points to a widget URL, but do not inspect the response body or repository.", "A correct URL is useful yet still does not prove the required ID body or durable resource."),
        near("Major: issue a GET for the collection and assert its count increased by one after the 201 response.", "Count can increase for the wrong widget and does not prove that the returned creation response contains its ID."),
        near("Suggestion: snapshot every response header so future transport changes are reviewed alongside creation behavior.", "Broad header snapshots add noise while leaving the required body field and persistence relationship unverified.")
      ],
      correctIndex: 1,
      explanation: "Status alone does not prove that callers receive the ID or that the resource persisted.",
      principle: "List the observable promises of an operation and assert each important one. A successful status code does not prove the response body, persisted state, emitted event, or other required side effect.",
      correctedCode: "assert response.status_code == 201\nwidget_id = response.json()[\"id\"]\nassert repository.exists(widget_id)"
    }
  }),
  level({
    id: 7,
    topic: "Time complexity",
    shortTopic: "Time",
    description: "Runtime growth at realistic production cardinality.",
    difficulty: "Advanced",
    coach: {
      message: "Performance review starts with growth, not micro-optimizations. Count the expensive operation and multiply it by production size.",
      thumbRules: [
        "A query inside a loop is a database-complexity smell until proven bounded.",
        "Repeated membership should trigger a data-structure check.",
        "Do not sort, shift, or compare more data than the output requires."
      ],
      identify: "Annotate each loop with n, each nested lookup with its cost, and each database call with expected cardinality and latency.",
      fix: "Quantify the call count, latency, or growth at production cardinality before proposing a change. Prefer the smallest algorithm or data-structure change that removes the dominant cost."
    },
    questions: [
      {
        id: "time-n-plus-one",
        title: "The query inside the loop",
        context: "The dashboard lists 500 orders; database latency is 12 ms per query.",
        code: "def order_rows(orders):\n    rows = []\n    for order in orders:\n        customer = Customer.get(order.customer_id)\n        rows.append((order.id, customer.name))\n    return rows",
        question: "What is the strongest production review?",
        hint: "Estimate database round trips.",
        answer: "The loop makes about 500 customer queries and adds roughly six seconds of latency. Fetch customers in one batch or join them.",
        distractors: [
          near("Major: issue all customer lookups concurrently so the 500 round trips overlap and wall-clock latency approaches one query.", "Concurrency can reduce latency but still sends 500 queries, amplifying database load and connection pressure."),
          near("Major: add a request-local dictionary so repeated customer IDs are queried once while unique customers keep individual lookups.", "Per-request memoization helps duplicate IDs but retains an N+1 worst case when the 500 orders have distinct customers."),
          near("Suggestion: add a five-minute process cache for Customer.get with a high maximum size and background expiry.", "A cache introduces freshness and invalidation complexity while the query can be bounded deterministically with a batch or join.")
        ],
        correctIndex: 1,
        explanation: "The loop performs one query per order. A join or batch makes query count bounded.",
        principle: "Count database or network calls using realistic production input sizes, not a one-item example. Work that looks constant inside a loop can become hundreds of round trips and dominate request latency.",
        correctedCode: "def order_rows(orders):\n    customers = Customer.get_many({o.customer_id for o in orders})\n    by_id = {c.id: c for c in customers}\n    return [(o.id, by_id[o.customer_id].name) for o in orders]"
      },
      {
        id: "time-membership",
        title: "The nested membership scan",
        context: "Both collections can hold 100,000 IDs.",
        code: "def missing_ids(source_ids, target_ids):\n    return [item for item in source_ids if item not in target_ids]",
        question: "Which change improves growth rate?",
        hint: "What does repeated list membership cost?",
        answer: "Each source ID scans target_ids, causing O(n × m) work. Build one target set for O(n + m) overall work.",
        distractors: [
          near("Major: sort target_ids once and binary-search it for every source ID, reducing membership from linear to logarithmic.", "This improves the nested scan but costs O(m log m + n log m), while a set gives the intended average O(n+m) approach."),
          near("Major: convert source_ids to a set before the comprehension so repeated source values are checked only once.", "This may lose ordering and duplicates from the result, and each remaining membership check still scans target_ids."),
          near("Suggestion: split source_ids across worker threads so the quadratic membership checks run in parallel.", "Parallelism does not repair the growth rate and adds coordination while the data-structure mismatch remains.")
        ],
        explanation: "Each source ID scans the target list. A set pays one linear construction cost and gives average constant lookup.",
        principle: "Choose a data structure based on the operation repeated most often. Lists are suitable for ordered traversal, while sets are usually better when the core operation is repeated membership testing.",
        correctedCode: "def missing_ids(source_ids, target_ids):\n    target_set = set(target_ids)\n    return [item for item in source_ids if item not in target_set]"
      },
      {
        id: "time-top-one",
        title: "Sorting to find one maximum",
        context: "Only the highest score is needed from a non-empty set of millions of candidates.",
        code: "def winner(candidates):\n    ranked = sorted(candidates, key=lambda c: c.score, reverse=True)\n    return ranked[0]",
        question: "What is the proportional alternative?",
        hint: "Does one maximum require total ordering?",
        answer: "Sorting all users costs O(n log n) to find one winner. Use max to select that user in one O(n) pass.",
        distractors: [
          near("Major: cache the fully sorted ranking by candidate count so repeated calls with the same-sized input reuse the result.", "Equal collection sizes do not imply equal candidates or scores, so this cache key returns incorrect winners."),
          near("Major: keep sorting but use an in-place list.sort call to avoid allocating the ranked list for millions of candidates.", "In-place sorting reduces one allocation but mutates the caller and retains O(n log n) work that the contract does not need."),
          near("Suggestion: maintain a heap of the top ten candidates so future callers can request more than only the winner.", "That solves a broader speculative requirement and performs extra retention and comparisons beyond the current one-result contract.")
        ],
        correctIndex: 2,
        explanation: "A full sort orders every candidate. Finding one maximum requires one linear scan.",
        principle: "Match the algorithm to the exact result the caller requests. A complete ordering does more work than selecting one minimum or maximum, and that extra work grows significantly with large inputs.",
        correctedCode: "def winner(candidates):\n    return max(candidates, key=lambda candidate: candidate.score)"
      },
      {
        id: "time-pop-zero",
        title: "A queue that shifts every item",
        context: "The worker drains hundreds of thousands of jobs, and callers reuse the original list afterward.",
        code: "def drain(jobs):\n    while jobs:\n        job = jobs.pop(0)\n        process(job)",
        question: "What makes queue work quadratic?",
        hint: "Front removal moves every remaining list element.",
        answer: "pop(0) shifts every remaining job, making the loop O(n²). Use deque.popleft for front removal.",
        distractors: [
          near("Major: reverse jobs once and use pop() from the end so every removal is O(1), while documenting that the input list is consumed.", "This can be linear but adds surprising reversal and destruction of caller-owned input; a deque models queue ownership directly."),
          near("Major: process jobs in slices of 1,000 and delete each processed prefix to reduce the number of shifting operations.", "Each prefix deletion still shifts the remaining list, producing repeated size-dependent movement and complex batching semantics."),
          near("Suggestion: call list.pop with an explicit index variable that increases after every processed job.", "Removing at growing indexes both shifts the list and skips jobs as positions change.")
        ],
        correctIndex: 3,
        explanation: "Every front removal shifts later values. A deque supports constant-time front removal.",
        principle: "Python lists are efficient at removing from the end but must shift elements when removing from the front. Use a deque when a workflow repeatedly consumes items from the front of a queue.",
        correctedCode: "from collections import deque\n\ndef drain(jobs):\n    queue = deque(jobs)\n    while queue:\n        process(queue.popleft())"
      }
    ],
    bonus: {
      id: "bonus-time",
      title: "Bonus: repeated string rebuilding",
      context: "The report has millions of fragments.",
      code: "report = \"\"\nfor fragment in fragments:\n    report += fragment",
      question: "Which construction avoids repeated copying?",
      hint: "Strings are immutable.",
      answer: "Repeated += can keep rebuilding the growing string. Combine all fragments once with ''.join.",
      distractors: [
          near("Major: use functools.reduce(operator.add, fragments, '') so concatenation happens in optimized library code rather than Python syntax.", "Reduce still performs repeated immutable concatenation and can rebuild the growing prefix on every step."),
        near("Major: concatenate batches of one thousand fragments and then concatenate those batch strings into the report.", "Batching reduces some copies but still repeatedly rebuilds the growing final string and adds unnecessary tuning."),
        near("Suggestion: convert fragments to a tuple before the loop so immutable input lets += reuse the existing report buffer.", "Tuple input does not change string immutability; report is still rebuilt as it grows.")
      ],
      correctIndex: 2,
      explanation: "Repeated immutable concatenation can copy the growing prefix many times. Joining once has work proportional to the final output size.",
      principle: "Repeatedly extending an immutable value can copy the accumulated content on every step. Gather the pieces in a mutable collection and combine them once when the final value is needed.",
      correctedCode: "report = \"\".join(fragments)"
    }
  }),
  level({
    id: 8,
    topic: "Space complexity",
    shortTopic: "Space",
    description: "Memory growth, streaming, and bounded retention.",
    difficulty: "Advanced",
    coach: {
      message: "Space review is about peak live data. A locally elegant expression can still materialize an input many times over.",
      thumbRules: [
        "Stream independent records instead of loading an unbounded input.",
        "Do not retain values when the output needs only an aggregate.",
        "Every cache needs a capacity and freshness policy."
      ],
      identify: "Circle read, list, split, deepcopy, cache, and collection conversions. Estimate how many full-size representations coexist.",
      fix: "Estimate peak live bytes and whether traffic can drive them without a bound. Stream or aggregate first; for retained state, require a capacity, freshness policy, and observable eviction behavior."
    },
    questions: [
      {
        id: "space-read-all",
        title: "The five-gigabyte string",
        context: "Audit files exceed 5 GB; each line is independent.",
        code: "def import_audit(path):\n    with open(path) as file:\n        content = file.read()\n    for line in content.splitlines():\n        import_line(line)",
        question: "What is the memory risk?",
        hint: "Count full-size representations held at once.",
        answer: "read() and splitlines() hold multiple copies of a five-gigabyte file. Iterate the file directly to keep memory bounded.",
        distractors: [
          near("Major: read fixed 8 MB chunks and call splitlines on each chunk independently before importing its lines.", "Chunking bounds memory, but lines split across chunk boundaries would be corrupted unless a carry-over buffer is implemented."),
          near("Major: memory-map the entire file so the operating system, rather than Python, controls which pages remain resident.", "Memory mapping may reduce copying, but line-wise file iteration is simpler and gives a clearer bounded-memory contract for sequential work."),
          near("Suggestion: delete content immediately after splitlines so the original five-gigabyte string can be reclaimed sooner.", "The full list of split lines is still materialized and can itself exceed memory before content is deleted.")
        ],
        explanation: "The entire file plus a list of every line can consume more than twice the file size.",
        principle: "If records can be processed independently, stream them instead of loading the complete input into memory. Peak memory should depend on the current record or bounded buffer, not total file size.",
        correctedCode: "def import_audit(path):\n    with open(path) as file:\n        for line in file:\n            import_line(line.rstrip(\"\\n\"))"
      },
      {
        id: "space-count-list",
        title: "Materializing just to count",
        context: "Events is a lazy stream with millions of entries.",
        code: "def error_count(events):\n    errors = [event for event in events if event.failed]\n    return len(errors)",
        question: "Which change keeps memory constant?",
        hint: "The result needs a number, not event objects.",
        answer: "The list keeps every failed event just to count them. Sum 1 from a generator without retaining the events.",
        distractors: [
          near("Major: retain only failed event IDs instead of full event objects before calling len, reducing bytes stored per failure.", "This lowers the constant factor but still grows memory with every failed event when only a count is needed."),
          near("Major: cap the errors list at ten thousand entries and extrapolate the final count from the observed failure rate.", "Sampling changes an exact count into an estimate and can be badly biased by nonuniform event ordering."),
          near("Suggestion: use itertools.tee so one iterator counts failures while the other remains available for later inspection.", "Tee buffers values not yet consumed by the slower iterator, potentially retaining the entire stream in memory.")
        ],
        correctIndex: 1,
        explanation: "The list retains every failure. A generator keeps only the running count.",
        principle: "When the output is only a count, sum, or other aggregate, update that aggregate as values are processed. Do not retain every matching object unless later behavior actually needs those objects.",
        correctedCode: "def error_count(events):\n    return sum(1 for event in events if event.failed)"
      },
      {
        id: "space-deepcopy",
        title: "Copying a read-only payload",
        context: "A 200 MB payload type exposes only a read-only API, profiling shows deepcopy duplicates its nested data, and only metadata changes.",
        code: "def attach_trace(payload, metadata):\n    copied = copy.deepcopy(payload)\n    return Envelope(payload=copied, metadata={**metadata, \"traced\": True})",
        question: "Which allocation needs justification?",
        hint: "Which object actually changes?",
        answer: "Nothing mutates the 200 MB payload, so the measured full deepcopy wastes memory. Share the original object.",
        distractors: [
          near("Major: replace deepcopy with copy.copy so only the 200 MB payload's outer container is duplicated.", "A shallow copy reduces recursive work but still allocates an unnecessary container when the payload is read-only and unchanged."),
          near("Major: serialize and deserialize the payload to guarantee no nested references are shared with the caller.", "This is another expensive deep copy with additional CPU and temporary memory, despite the explicit read-only ownership contract."),
          near("Suggestion: cache the copied payload by object ID so later trace attachments can reuse the same defensive copy.", "The cache retains huge values, depends on fragile identity lifetime, and still performs an unnecessary first copy.")
        ],
        correctIndex: 2,
        explanation: "The measured deep copy duplicates a large object graph even though neither the envelope nor its consumers mutate that payload.",
        principle: "Copying is useful when code must modify data without affecting its owner, but defensive copies have real time and memory costs. Establish a read-only ownership contract, then copy only the portion that will actually be mutated.",
        correctedCode: "def attach_trace(payload, metadata):\n    return Envelope(payload=payload, metadata={**metadata, \"traced\": True})"
      },
      {
        id: "space-cache",
        title: "The cache with no ceiling",
        context: "Results are small, but a long-running process sees millions of unique queries and search data changes over time.",
        code: "cache = {}\n\ndef search(query):\n    if query not in cache:\n        cache[query] = run_search(query)\n    return cache[query]",
        question: "What blocks approval?",
        hint: "What, if anything, removes a key?",
        answer: "The cache retains every query forever. Add a measured capacity, eviction, and freshness policy with cache metrics.",
        distractors: [
          near("Major: add a ten-minute TTL to every entry while allowing any number of new queries during that interval.", "Expiry limits retention duration but a traffic spike can still create millions of entries before any expire."),
          near("Major: clear the entire dictionary whenever it reaches ten thousand entries so memory has a hard ceiling.", "A hard clear bounds size but creates cache stampedes and discards hot entries; a measured eviction policy is safer."),
          near("Suggestion: store weak references to results so garbage collection can reclaim values when no caller holds them.", "Weak references are opportunistic, unsupported for some values, and do not define freshness or a reliable capacity bound.")
        ],
        correctIndex: 3,
        explanation: "Every unique query and result remains for process lifetime, so memory grows with traffic.",
        principle: "A production cache needs a retention bound based on entry count or weight, plus a freshness rule for changing data. Monitor hit rate and eviction behavior so the chosen bound is evidence-based rather than arbitrary.",
        correctedCode: "from cachetools import TTLCache\n\nsearch_cache = TTLCache(maxsize=2_000, ttl=300)\n\ndef search(query):\n    if query not in search_cache:\n        search_cache[query] = run_search(query)\n    return search_cache[query]"
      }
    ],
    bonus: {
      id: "bonus-space",
      title: "Bonus: ten million integers at once",
      context: "The loop consumes values once.",
      code: "for index in list(range(10_000_000)):\n    process(index)",
      question: "Which allocation is unnecessary?",
      hint: "Range is already iterable.",
      answer: "list(range(...)) stores ten million integers. Iterate the lazy range directly.",
      distractors: [
        near("Major: convert the range to an array of compact unsigned integers so each of the ten million entries uses fewer bytes.", "A compact array lowers the constant factor but still allocates all values that the one-pass loop can generate lazily."),
        near("Major: process list(range(...)) in slices and delete each slice after use to lower memory during later iterations.", "The complete ten-million-entry list already exists before slicing begins, so peak allocation is unchanged."),
        near("Suggestion: replace the list with a tuple so the values cannot be accidentally mutated while processing.", "Immutability is irrelevant to the loop and the tuple still eagerly materializes all entries.")
      ],
      correctIndex: 3,
      explanation: "The list allocates ten million references before work starts. Range keeps memory bounded.",
      principle: "Keep data lazy when the consumer makes only one sequential pass. Materialize an iterable only when the program truly needs random access, repeated traversal, or a stable stored snapshot.",
      correctedCode: "for index in range(10_000_000):\n    process(index)"
    }
  }),
  level({
    id: 9,
    topic: "Concurrency safety",
    shortTopic: "Concurrency",
    description: "Async boundaries, races, and controlled parallelism.",
    difficulty: "Senior",
    coach: {
      message: "Concurrency review searches for interleavings. Any await, shared write, or read-modify-write sequence is a place another worker can intervene.",
      thumbRules: [
        "Async syntax does not make a synchronous dependency non-blocking.",
        "Read-modify-write requires atomic storage semantics, not only successful calls.",
        "Concurrency must have an explicit in-flight budget."
      ],
      identify: "Mark every await and shared variable, then interleave two requests line by line. Count tasks created before the first completion.",
      fix: "Describe one concrete failing interleaving and its blast radius. Then request the narrow invariant: non-blocking I/O, local context, atomic storage, minimal lock scope, or bounded work."
    },
    questions: [
      {
        id: "concurrency-blocking-io",
        title: "Async in name only",
        context: "This runs on a shared event loop.",
        code: "async def fetch_profile(user_id):\n    response = requests.get(\n        f\"https://profiles.internal/{user_id}\", timeout=5\n    )\n    return response.json()",
        question: "Which issue blocks approval?",
        hint: "What happens while requests.get waits?",
        answer: "requests.get blocks the event loop during network waits. Use an async HTTP client or run it in a worker thread.",
        distractors: [
          near("Major: reuse a requests.Session so connection pooling reduces the time spent waiting on each profile call.", "Connection reuse can improve latency, but requests remains synchronous and blocks the shared event loop while waiting."),
          near("Major: wrap this coroutine in asyncio.wait_for with a four-second deadline so the event loop can cancel slow calls.", "The synchronous call blocks the loop itself, preventing the timeout coroutine from running until the call returns."),
          near("Suggestion: increase the server's default thread pool so requests.get has more workers available during traffic spikes.", "This code never submits work to that pool, so increasing it cannot move the synchronous call off the event-loop thread.")
        ],
        correctIndex: 2,
        explanation: "The synchronous request can monopolize the event-loop thread and stall unrelated coroutines.",
        principle: "Declaring a function async does not make synchronous work non-blocking. Every slow dependency it calls must support asynchronous waiting, or the blocking work must be isolated from the shared event-loop thread.",
        correctedCode: "async def fetch_profile(user_id):\n    response = await async_client.get(\n        f\"https://profiles.internal/{user_id}\", timeout=5\n    )\n    return response.json()"
      },
      {
        id: "concurrency-counter",
        title: "Read, then write",
        context: "Multiple workers increment one database record.",
        code: "def increment_usage(user_id):\n    usage = repository.get(user_id)\n    usage.count += 1\n    repository.save(usage)",
        question: "Which race loses increments?",
        hint: "Let two workers both read 10.",
        answer: "Two workers can save the same increment and lose an update. Use an atomic database operation.",
        distractors: [
          near("Major: guard the function with a process-level threading.Lock so only one thread performs the update at a time.", "A local lock cannot coordinate other worker processes or service instances updating the same database row."),
          near("Major: read the record a second time immediately before save and retry if its count differs from the first read.", "Another worker can update between the second read and save, leaving the same check-then-act race."),
          near("Suggestion: retry repository.save after any database exception, using the newly incremented in-memory object.", "Blind retry can overwrite a newer value again unless the database detects versions or performs an atomic increment.")
        ],
        explanation: "Both workers can compute 11 and save it, losing one valid increment.",
        principle: "A read, local calculation, and write are separate operations unless the storage system makes them atomic. Review what happens when two workers read the same old value before either writes its update.",
        correctedCode: "def increment_usage(user_id):\n    repository.atomic_increment(user_id, field=\"count\", amount=1)"
      },
      {
        id: "concurrency-global",
        title: "One global request context",
        context: "The process handles requests concurrently.",
        code: "current_user = None\n\nasync def handle(request):\n    global current_user\n    current_user = await authenticate(request)\n    await audit_request(request)\n    return await render_dashboard(current_user)",
        question: "What cross-request failure is possible?",
        hint: "Pause A, then let B assign the global.",
        answer: "Another request can overwrite current_user. Keep it local and pass the authenticated user explicitly.",
        distractors: [
          near("Major: lock only the assignment to current_user so concurrent requests cannot write the global at the exact same moment.", "The lock is released before audit_request awaits, allowing another request to overwrite the value before it is read."),
          near("Major: store users in a global dictionary keyed by id(request) and remove each entry after rendering.", "This can isolate values only if every downstream access carries the key, and exception paths can leak entries; a local value already provides safe scope."),
          near("Suggestion: assign None to current_user in a finally block after render_dashboard completes.", "Cleanup shortens retention but cannot stop another request from overwriting or reading the global during the existing await.")
        ],
        correctIndex: 2,
        explanation: "Another request can overwrite current_user while the first awaits, mixing identities.",
        principle: "Request-specific identity, authorization, and trace data must not live in mutable process globals. Store them in the request context or pass them explicitly so concurrent requests cannot overwrite one another.",
        correctedCode: "async def handle(request):\n    current_user = await authenticate(request)\n    await audit_request(request, current_user)\n    return await render_dashboard(current_user)"
      },
      {
        id: "concurrency-fanout",
        title: "Unbounded fan-out",
        context: "urls is a list of 100,000 items; the dependency permits at most 100 concurrent requests.",
        code: "async def fetch_all(urls):\n    tasks = [asyncio.create_task(fetch(url)) for url in urls]\n    return await asyncio.gather(*tasks)",
        question: "Which operational risk matters?",
        hint: "Count tasks before the first result.",
        answer: "Creating every task at once exceeds dependency and task-memory limits. Schedule at most 100 URLs in each bounded batch.",
        distractors: [
          near("Major: consume results with asyncio.as_completed so completed requests release memory before the slowest request finishes.", "As_completed changes result consumption, but the list comprehension has already created all one hundred thousand tasks."),
          near("Major: pass return_exceptions=True to gather so one failed URL cannot cancel the remaining requests.", "Failure isolation may be useful, but it does not bound task creation, connections, or downstream concurrency."),
          near("Suggestion: sleep for ten milliseconds after each create_task call to spread the burst across roughly sixteen minutes.", "Pacing task creation approximates a rate but does not enforce the dependency's hard in-flight limit and makes runtime input-sized.")
        ],
        correctIndex: 3,
        explanation: "The function can exceed memory, connection, and downstream limits immediately.",
        principle: "Concurrency limits should bound both active work and queued work. Creating an unbounded number of tasks can exhaust memory or overwhelm a dependency even when each individual operation is asynchronous.",
        correctedCode: "async def fetch_all(urls):\n    results = []\n    for start in range(0, len(urls), 100):\n        batch = urls[start:start + 100]\n        results.extend(\n            await asyncio.gather(*(fetch(url) for url in batch))\n        )\n    return results"
      }
    ],
    bonus: {
      id: "bonus-concurrency",
      title: "Bonus: awaiting while holding a lock",
      context: "Remote I/O takes seconds; every request needs the lock.",
      code: "async with account_lock:\n    account = cache[user_id]\n    profile = await remote_profile(user_id)\n    account.update(profile)",
      question: "Why is the critical section too wide?",
      hint: "Other waiters cannot enter during I/O.",
      answer: "The lock is held during slow remote I/O, blocking every waiter. Fetch first, then lock only for the shared update.",
      distractors: [
        near("Major: add a timeout around remote_profile so the account lock is never held for more than two seconds.", "A timeout caps the worst case but still serializes all waiters for the full network duration on ordinary calls."),
        near("Major: replace account_lock with a reentrant lock so nested account updates cannot deadlock while awaiting the profile.", "Reentrancy addresses repeated ownership by one task, not the excessive critical section or blocking of unrelated waiters."),
        near("Suggestion: fetch the profile twice inside the lock and compare responses before updating shared account state.", "This doubles slow I/O while holding the lock and provides no concurrency guarantee about the remote data.")
      ],
      explanation: "Holding a lock across remote I/O serializes unrelated work and creates a convoy.",
      principle: "Keep a critical section as small as correctness allows. Do not hold a shared lock during slow network or disk I/O when that work can happen before the lock is acquired.",
      correctedCode: "profile = await remote_profile(user_id)\nasync with account_lock:\n    account = cache[user_id]\n    account.update(profile)"
    }
  }),
  level({
    id: 10,
    topic: "Production reliability",
    shortTopic: "Reliability",
    description: "Cross-service risk, safe rollout, and customer impact.",
    difficulty: "Checkpoint",
    checkpoint: true,
    coach: {
      message: "L6 review expands beyond the diff. Trace data, side effects, mixed versions, blast radius, detection, ownership, and recovery.",
      thumbRules: [
        "Authorize before touching sensitive data, including logs and existence checks.",
        "Retries of external side effects require stable idempotency and reconciliation.",
        "High-blast-radius changes need staged exposure, guardrails, and tested rollback."
      ],
      identify: "Draw the rollout timeline with old and new versions together. Mark irreversible effects, ambiguous timeouts, protected data paths, and the first reliable alarm.",
      fix: "State the customer failure and blast radius before the mechanism. Require expand-and-contract, durable operation identity, staged exposure, measurable stop conditions, clear operational ownership, and tested rollback."
    },
    questions: [
      {
        id: "reliability-authorization",
        title: "Authorization after disclosure",
        context: "Salary records are restricted to HR managers.",
        code: "def salary_record(request, employee_id):\n    record = Salary.get(employee_id)\n    audit_log.info(\"salary=%s\", record.amount)\n    if not request.user.is_hr_manager:\n        return Response(status=403)\n    return Response(record.to_dict())",
        question: "Which review addresses the risk?",
        hint: "Trace protected data before authorization.",
        answer: "Salary is read before access is checked. Authorize first and keep salary values out of logs.",
        distractors: [
          near("Major: keep the current authorization order but redact record.amount from the log so denied requests cannot leak the numeric salary.", "Redaction closes the log leak, but unauthorized requests still access a restricted record before permission is established."),
          near("Major: fetch only Salary.exists(employee_id) before authorization so the endpoint can distinguish missing records from forbidden ones.", "Even an existence check can disclose restricted employee information and creates an enumeration channel before authorization."),
          near("Suggestion: encrypt the salary value before writing it to the audit log and let authorized analysts decrypt it later.", "Routine logs remain an unnecessary secondary store for sensitive salary data, with broader access and retention risk.")
        ],
        correctIndex: 3,
        explanation: "The salary is fetched and logged before access is checked, disclosing it through logs.",
        principle: "Authorization must happen before sensitive data is fetched, transformed, logged, or returned. Denying the final response is too late if an earlier step has already exposed the information.",
        correctedCode: "def salary_record(request, employee_id):\n    if not request.user.is_hr_manager:\n        return Response(status=403)\n    record = Salary.get(employee_id)\n    audit_log.info(\"salary record accessed\", extra={\"employee_id\": employee_id})\n    return Response(record.to_dict())"
      },
      {
        id: "reliability-schema",
        title: "A breaking event rename",
        context: "The producer currently emits customerId; a new release renames it to customer_id, and twelve consumers deploy independently.",
        code: "event = {\n    \"order_id\": order.id,\n    \"customer_id\": order.customer.id,  # customerId removed\n}",
        question: "What blocks immediate rollout?",
        hint: "Old consumers read the old field.",
        answer: "Removing customerId breaks lagging consumers. Publish both fields, verify every consumer migrated, then remove customerId.",
        distractors: [
          near("Major: register the renamed schema as incompatible so the schema registry blocks publication until every consumer owner acknowledges it.", "An acknowledgement gate documents risk but does not make old deployed binaries understand the new field during rollout."),
          near("Major: deploy consumers that read only customer_id first, wait one hour, and then switch the producer to the new field.", "This can still break any lagging, rolled-back, or unobserved consumer because the producer stops sending the old field immediately."),
          near("Suggestion: publish the renamed event to a new topic while leaving consumers to migrate when they next release.", "A new topic avoids breaking the old one, but without dual publication and an adoption plan, new consumers receive no events during migration.")
        ],
        explanation: "An in-place rename breaks old consumers during mixed-version deployment.",
        principle: "When producers and consumers cannot deploy atomically, evolve their contract through a period that supports both versions. Add the new form first, migrate and observe consumers, and remove the old form only after verification.",
        correctedCode: "event = {\n    \"order_id\": order.id,\n    \"customerId\": order.customer.id,\n    \"customer_id\": order.customer.id,\n}"
      },
      {
        id: "reliability-payment",
        title: "The ambiguous payment timeout",
        context: "The queue is at-least-once, and the provider may accept a charge before the client observes a timeout.",
        code: "def handle_payment(event):\n    try:\n        charge = payments.charge(event[\"card\"], event[\"amount\"])\n        mark_paid(event[\"order_id\"], charge.id)\n    except TimeoutError:\n        queue.retry(event)",
        question: "What must be resolved before rollout?",
        hint: "Timeout describes observation, not effect.",
        answer: "Treat timeout as an unknown outcome. Reuse one durable idempotency key and reconcile provider state before retrying.",
        distractors: [
          near("Major: acquire a distributed lock by order ID before charging so two workers cannot call the provider concurrently.", "A lock prevents simultaneous calls but not a later retry after the first ambiguous timeout has released the lock."),
          near("Major: include the queue event ID in application logs and reuse it on retries so duplicate charges can be traced afterward.", "Traceability helps response, but an identifier in local logs does not make the provider operation idempotent."),
          near("Suggestion: mark every timed-out payment for manual review and never retry it automatically.", "This avoids automatic duplicates but leaves recoverable payments unresolved and still needs provider reconciliation to learn the actual outcome.")
        ],
        correctIndex: 1,
        explanation: "The provider may complete the charge before its response is lost. At-least-once delivery plus a fresh charge request can double-charge the customer.",
        principle: "A retry is safe only when repeating the operation cannot create a second effect. Give each logical operation a stable identity, persist its state, and reconcile timeouts where the remote outcome is unknown.",
        correctedCode: "def handle_payment(event):\n    key = f\"charge:order:{event['order_id']}\"\n    try:\n        charge = payments.charge(\n            event[\"card\"], event[\"amount\"], idempotency_key=key\n        )\n    except TimeoutError:\n        queue.reconcile_payment(event[\"order_id\"], key)\n        return\n    mark_paid(event[\"order_id\"], charge.id)"
      },
      {
        id: "reliability-rollout",
        title: "The all-at-once launch",
        context: "A new ranking model changes feeds for 50 million users.",
        code: "def rank_feed(user, items):\n    return new_model.rank(user, items)  # global on deploy",
        question: "What should an L6-minded reviewer require?",
        hint: "Consider detection, blast radius, and recovery.",
        answer: "A global switch has no learning stage. Use a feature gate, canary, guardrails, owner, and tested rollback.",
        distractors: [
          near("Major: shadow-run the new model for all users and compare its rankings for one day, then enable its output globally in one step.", "Shadowing validates offline behavior, but the serving change still has full blast radius and no staged rollback signal."),
          near("Major: add automatic rollback when global error rate rises five percent after deployment, without introducing a feature gate.", "Rollback automation is useful, but millions of users can be affected before the coarse global signal triggers and deployment reversal completes."),
          near("Suggestion: release during the lowest-traffic hour with the model author and on-call engineer watching dashboards together.", "Staffing and timing improve response but do not bound exposure, define guardrails, or provide a tested instant rollback path.")
        ],
        explanation: "Global activation has no bounded learning, automated guardrail, or fast recovery path.",
        principle: "The larger a change's possible customer impact, the smaller its first exposure should be. Define measurable guardrails, a responsible owner, and a tested rollback path before increasing traffic.",
        correctedCode: "def rank_feed(user, items):\n    if rollout.enabled_for(user):\n        return new_model.rank(user, items)\n    return current_model.rank(user, items)"
      }
    ],
    bonus: {
      id: "bonus-reliability",
      title: "Bonus: destructive migration first",
      context: "Old application instances run during deployment.",
      code: "ALTER TABLE users DROP COLUMN display_name;\n# new code reads preferred_name",
      question: "Which rollout is safe?",
      hint: "Old instances still read the removed column.",
      answer: "Dropping the old column first breaks running code. Add, backfill, migrate, verify, then drop it.",
      distractors: [
        near("Major: stop all old application instances, drop the column, then start only the new version during a scheduled maintenance window.", "A coordinated outage could work operationally, but it creates avoidable downtime and a difficult rollback for a change that supports compatible evolution."),
        near("Major: keep the drop first but wrap every old display_name read in an exception handler that falls back to preferred_name.", "Old binaries containing the original query are already deployed and cannot gain this fallback after the column disappears."),
        near("Suggestion: take a database backup immediately before dropping display_name so the column can be restored if error rates rise.", "A backup helps disaster recovery but restoration is slow and does not keep mixed application versions compatible during rollout.")
      ],
      explanation: "Dropping first breaks old instances during the mixed-version window.",
      principle: "Use expand-and-contract for schema changes across mixed application versions. Add the new schema, migrate data and code while both forms work, verify usage, and perform destructive removal only at the end.",
      correctedCode: "# release 1: add, backfill, dual-read/write\n# release 2: verify all callers\n# release 3: drop display_name"
    }
  }),
];

export const BONUS_QUESTIONS = REVIEW_LEVELS.map((item) => item.bonus);
export const PRACTICE_QUESTIONS = REVIEW_LEVELS.flatMap((item) => item.practiceQuestions);

export function findBonusQuestion(issue) {
  return BONUS_QUESTIONS.find((item) => item.issue === issue) ?? null;
}

export function findPracticeQuestions(issue) {
  return REVIEW_LEVELS.find((item) => item.topic === issue)?.practiceQuestions ?? [];
}
