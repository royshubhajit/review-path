export const CONCEPT_ARTICLES_FOUNDATIONS = {
  // Level 1: Python basics
  "basics-identity": {
    title: "Equality and identity answer different questions",
    intro: "Equality compares values; identity asks whether two references point to the very same object. String interning can make the wrong operator appear reliable in small tests.",
    keyPoints: [
      "Use == for domain values such as status text, numbers, and records whose contents matter.",
      "Reserve is for object-identity contracts and singleton sentinels such as None."
    ],
    example: {
      code: `received = "".join(["rea", "dy"])
expected = "ready"

assert received == expected
# received is expected is not guaranteed`,
      explanation: "The runtime-built string has the required value even if Python stores it as a different object."
    },
    reviewLens: "Flag is or is not beside strings, numbers, and freshly constructed values; ask whether the contract cares about sameness or equality."
  },
  "basics-zero": {
    title: "Truthiness can erase a valid zero",
    intro: "A broad falsy check groups 0 with None, False, empty containers, and empty text. That is unsafe when zero has its own business meaning.",
    keyPoints: [
      "Define one explicit sentinel for omitted input instead of treating every falsy value as absent.",
      "Exercise defaults with both the sentinel and valid boundary values such as 0."
    ],
    example: {
      code: `def page_size(value=None):
    if value is None:
        return 50
    return value

assert page_size(0) == 0`,
      explanation: "Only omission activates the default; an explicit request for zero survives unchanged."
    },
    reviewLens: "At every if not value check, list the falsy values the API accepts and verify they really share one meaning."
  },
  "basics-division": {
    title: "Floor division changes the metric",
    intro: "The // operator computes a floored quotient, not merely an integer-looking division. Once the fraction is discarded, formatting cannot recover it.",
    keyPoints: [
      "Use / when a ratio or mean must preserve a fractional result.",
      "Use // only when rounding down is an intentional part of the function's contract."
    ],
    example: {
      code: `total = 21
count = 2

assert total / count == 10.5
assert total // count == 10`,
      explanation: "The two operators encode different answers even though both operands are integers."
    },
    reviewLens: "Read every // as the phrase round down and check whether that phrase belongs in the requested calculation."
  },
  "basics-alias": {
    title: "Assignment shares a mutable object",
    intro: "Giving a list or dictionary another name does not copy it. A mutation through either name is visible through both.",
    keyPoints: [
      "Treat assignment as reference sharing until an explicit copy boundary appears.",
      "Copy caller-owned data before mutation when the function promises to preserve its input."
    ],
    example: {
      code: `defaults = {"theme": "light"}
result = defaults.copy()
result["theme"] = "dark"

assert defaults["theme"] == "light"`,
      explanation: "The shallow copy is enough here because the changed value lives directly in the outer dictionary."
    },
    reviewLens: "Trace the object, not just variable names: if two names can reach the same mutable value, look for writes through either path."
  },
  "basics-chained-range": {
    title: "The middle operand controls a comparison chain",
    intro: "Python turns a <= b <= c into two comparisons joined by and, reusing b in both. Putting the wrong value in the middle silently checks a different range.",
    keyPoints: [
      "Place the value being bounded between the lower and upper limits.",
      "Test one value below, inside, and above the interval to expose a missing bound."
    ],
    example: {
      code: `def in_range(score, low, high):
    return low <= score <= high

assert not in_range(101, 0, 100)`,
      explanation: "The score is the shared middle operand, so both bounds constrain it."
    },
    reviewLens: "Expand every chained comparison mentally into two clauses and name the operands each clause actually compares."
  },
  "basics-config-zero": {
    title: "Boolean fallback is broader than missing-value fallback",
    intro: "The expression configured or default chooses the fallback for every falsy configured value. Configuration often gives 0, false, and empty text distinct meanings.",
    keyPoints: [
      "Retrieve the value first, then compare with the configuration's documented missing sentinel.",
      "Do not rewrite a deliberate zero merely because a concise or expression is available."
    ],
    example: {
      code: `delay = settings.get("delay_seconds")
effective_delay = 30 if delay is None else delay

assert effective_delay == 0  # when delay is 0`,
      explanation: "An absent key gets the default, while a configured zero can disable the delay."
    },
    reviewLens: "Search configuration code for or defaults and compare each falsy input with the setting's documented semantics."
  },
  "basics-shallow-copy": {
    title: "A shallow copy stops at the first container",
    intro: "dict.copy creates a new outer mapping but retains references to nested dictionaries and lists. Mutating a nested path can still alter the source.",
    keyPoints: [
      "Copy every mutable node along the path you intend to change, or rebuild that path immutably.",
      "Prefer targeted copies when the structure and mutation are known; use deep copying only with a deliberate object policy."
    ],
    example: {
      code: `base = {"routing": {"regions": ["us"]}}
result = {
    **base,
    "routing": {
        **base["routing"],
        "regions": [*base["routing"]["regions"], "eu"],
    },
}`,
      explanation: "Each mutable container on the edited path is rebuilt, so base keeps its original region list."
    },
    reviewLens: "After any shallow copy, follow the next mutation through brackets or attributes and check which nested objects remain shared."
  },
  "basics-exhausted-iterator": {
    title: "Iterators remember how far they have traveled",
    intro: "filter, generators, and many stream objects are one-pass iterators. Consuming them for a count leaves fewer or no items for the next consumer.",
    keyPoints: [
      "Materialize once when multiple later operations need the same finite sequence.",
      "For large streams, combine counting and processing in one pass instead of assuming rewindability."
    ],
    example: {
      code: `failed = [event for event in events if event.failed]
count = len(failed)
store(failed)`,
      explanation: "One materialized list supplies both the count and the complete values."
    },
    reviewLens: "Mark every iterator consumer—next, any, sum, list, loops—and check whether a later consumer expects the original sequence."
  },
  "basics-bool-key": {
    title: "True and 1 occupy the same dictionary slot",
    intro: "Python booleans are integers for equality and hashing: True == 1 and False == 0. Dictionaries therefore cannot distinguish those values as keys.",
    keyPoints: [
      "Use distinct domain labels or separate fields when Boolean and numeric categories must remain separate.",
      "Changing insertion order or dictionary type cannot separate keys that compare equal and share a hash."
    ],
    example: {
      code: `counts = {
    ("success", True): 0,
    ("status_code", 1): 0,
}

assert len(counts) == 2`,
      explanation: "The namespace in each composite key preserves the intended category."
    },
    reviewLens: "Inspect heterogeneous dictionary keys for equality collisions, especially bool versus int and numerically equal cross-types."
  },
  "basics-or-condition": {
    title: "or does not repeat the comparison",
    intro: "In x == a or b, Python evaluates b as a standalone truth value. A non-empty string makes the condition succeed regardless of x.",
    keyPoints: [
      "Repeat the complete comparison on both sides of or, or use membership for a set of allowed values.",
      "Test authorization predicates with a clearly unauthorized input, not only each allowed role."
    ],
    example: {
      code: `ALLOWED_ROLES = {"admin", "owner"}

def can_delete(role):
    return role in ALLOWED_ROLES`,
      explanation: "Membership expresses one value checked against two complete alternatives."
    },
    reviewLens: "Flag bare literals and variables on either side of and or or when the surrounding expression appears to intend repeated comparisons."
  },
  "basics-singleton-tuple": {
    title: "The comma creates a one-item tuple",
    intro: "Parentheses only group an expression; a trailing comma creates a singleton tuple. Without it, membership against a string performs substring matching.",
    keyPoints: [
      "Write (value,) for a one-item tuple, or use a set when expressing allowed values.",
      "Remember that empty text and short substrings can satisfy membership in a larger string."
    ],
    example: {
      code: `allowed_roles = ("admin",)

assert "admin" in allowed_roles
assert "min" not in allowed_roles`,
      explanation: "Tuple membership compares whole elements; string membership searches substrings."
    },
    reviewLens: "When parentheses contain one candidate value, look for the comma and verify that in is searching a container rather than a string."
  },
  "basics-boolean-precedence": {
    title: "and binds more tightly than or",
    intro: "Python evaluates and before or. An ungrouped policy can let one alternative bypass a condition meant to apply to every alternative.",
    keyPoints: [
      "Use parentheses to mirror the policy's logical groups even when you know the precedence table.",
      "Test every role or branch with the shared prerequisite set to false."
    ],
    example: {
      code: `def can_manage(user):
    has_role = user.is_admin or user.is_owner
    return user.active and has_role`,
      explanation: "Naming the grouped role condition makes the active requirement visibly apply to both roles."
    },
    reviewLens: "For mixed and/or expressions, rewrite the condition as a sentence and parenthesize the clauses that share a requirement."
  },
  "bonus-basics": {
    title: "Empty and absent are different states",
    intro: "An empty collection can be an intentional answer, while None often means the caller supplied no answer. A truthy fallback collapses those states.",
    keyPoints: [
      "Use an explicit None check when empty input is valid.",
      "Decide whether a fallback may be shared or should be copied before returning mutable defaults."
    ],
    example: {
      code: `def selected(items=None):
    if items is None:
        return list(DEFAULT_ITEMS)
    return items

assert selected([]) == []`,
      explanation: "The explicit empty selection remains empty, while omission receives a fresh default list."
    },
    reviewLens: "At collection fallbacks, test None and an empty collection separately and check ownership of any mutable default returned."
  },
  "test-1-basics-false-timeout": {
    title: "Disabled timeout is not a missing timeout",
    intro: "A zero timeout may encode an explicit disabled state. Boolean fallback silently changes that state into a real waiting period.",
    keyPoints: [
      "Document the sentinel for unset configuration independently from the value that disables behavior.",
      "Preserve zero through parsing, validation, and default application."
    ],
    example: {
      code: `configured = config.get("timeout_seconds")
timeout_seconds = 60 if configured is None else configured`,
      explanation: "The code distinguishes no configuration from an explicit zero-second setting."
    },
    reviewLens: "Follow timeout values end to end and flag any or or not step that can turn 0 into a positive duration."
  },
  "test-1-basics-runtime-string": {
    title: "Runtime text must be compared by value",
    intro: "Strings decoded from requests are ordinary runtime objects. Their storage identity is not part of a text-based API contract.",
    keyPoints: [
      "Compare decoded text with == after any required normalization or validation.",
      "Do not rely on literal interning, module constants, or validation to make string identity stable."
    ],
    example: {
      code: `payload = {"status": "accepted"}
if payload["status"] == "accepted":
    enqueue(payload)`,
      explanation: "The comparison accepts equal status text regardless of how the decoder allocated the string."
    },
    reviewLens: "Treat is beside request, database, or file-derived strings as a correctness defect unless the value was intentionally interned by contract."
  },
  "test-1-basics-default-list": {
    title: "Mutable defaults outlive individual calls",
    intro: "Default argument expressions run when Python defines the function. A list default is therefore one persistent object shared by callers that omit the argument.",
    keyPoints: [
      "Use None as the default and allocate fresh request-owned state inside the function.",
      "Copy an explicitly supplied list only if the function promises not to mutate caller-owned data."
    ],
    example: {
      code: `def audit(event, entries=None):
    if entries is None:
        entries = []
    entries.append(event)
    return entries`,
      explanation: "Each omitted argument creates a new list, while a supplied list retains explicit caller-controlled behavior."
    },
    reviewLens: "Scan signatures for list, dict, set, or constructed-object defaults and look for mutation anywhere in the function."
  },
  "test-1-basics-generator-membership": {
    title: "Peeking removes the first generator item",
    intro: "next is not a read-only emptiness check; it advances the generator. Returning the remainder after a peek silently omits the consumed item.",
    keyPoints: [
      "Materialize a bounded result when you need both emptiness and the complete sequence.",
      "For streaming code, preserve the peeked item explicitly, for example with itertools.chain."
    ],
    example: {
      code: `from itertools import chain

first = next(matches, None)
all_matches = [] if first is None else list(chain([first], matches))`,
      explanation: "The consumed first match is put back in front of the remaining iterator."
    },
    reviewLens: "Whenever next probes an iterator, trace where that exact item goes and whether later consumers expect it."
  },
  "test-1-basics-chain": {
    title: "A range check must bind both limits to the value",
    intro: "A comparison chain is read through its middle expression. If the lower limit occupies that position, the upper limit never sees the candidate value.",
    keyPoints: [
      "Write inclusive ranges in their natural order: low <= value <= high.",
      "Include an above-maximum test because below-minimum tests alone cannot reveal the missing upper comparison."
    ],
    example: {
      code: `def valid(score, low, high):
    return low <= score <= high

assert valid(100, 0, 100)
assert not valid(101, 0, 100)`,
      explanation: "Boundary and just-outside cases prove that both comparisons constrain score."
    },
    reviewLens: "Expand a chained expression into pairwise comparisons and verify that each configured bound is compared with the candidate."
  },
  "test-1-basics-nested-copy": {
    title: "Copy the mutable path, not only the root",
    intro: "A new outer dictionary does not establish ownership of its descendants. The nested list can still be shared with a base configuration.",
    keyPoints: [
      "Identify the precise path being changed and copy each mutable container on that path.",
      "Test that the result changed and the source remained byte-for-byte or value-for-value unchanged."
    ],
    example: {
      code: `regions = [*base["routing"]["regions"], new_region]
result = {**base, "routing": {**base["routing"], "regions": regions}}`,
      explanation: "The outer mapping, routing mapping, and edited region list are all newly owned."
    },
    reviewLens: "Do not stop at copy(); compare object ownership at the exact nested append, update, or assignment."
  },
  "test-2-basics-bool-key": {
    title: "Dictionary categories need distinct identities",
    intro: "Dictionary keys are distinguished by hash and equality, not by displayed type names. True and 1 intentionally compare equal in Python.",
    keyPoints: [
      "Model reporting dimensions with named fields, enums, or namespaced keys.",
      "Do not expect OrderedDict or insertion order to preserve equal keys separately."
    ],
    example: {
      code: `counts = {
    "successful_request": 0,
    "status_code_1": 0,
}

counts["successful_request"] += 1`,
      explanation: "Domain labels keep two reporting dimensions separate even when their raw values are True and 1."
    },
    reviewLens: "For maps built from mixed external values, test equal cross-type keys before assuming their buckets are independent."
  },
  "test-2-basics-single-tuple": {
    title: "String membership is substring search",
    intro: "When a supposed one-item tuple is actually a string, in accepts substrings rather than one complete role value. Even the empty string is contained in every string.",
    keyPoints: [
      "Use equality for exactly one allowed value or a real collection for several values.",
      "A one-item tuple needs a trailing comma; parentheses alone do not change the type."
    ],
    example: {
      code: `ALLOWED = {"admin"}

assert "admin" in ALLOWED
assert "ad" not in ALLOWED`,
      explanation: "Set membership compares complete elements and cannot accidentally authorize a substring."
    },
    reviewLens: "Check the actual type on the right side of in, especially constants written as a single parenthesized string."
  },
  "test-2-basics-floor-average": {
    title: "An exact mean needs true division",
    intro: "Averages often contain fractions even when every sample is an integer. Floor division introduces a downward bias before presentation code sees the value.",
    keyPoints: [
      "Compute the promised metric with /, then round only at an explicitly chosen display boundary.",
      "Use a sample set with a non-integral mean to distinguish / from //."
    ],
    example: {
      code: `samples = [10, 11]
mean = sum(samples) / len(samples)

assert mean == 10.5`,
      explanation: "The fractional component remains available for later formatting or aggregation."
    },
    reviewLens: "Challenge average, rate, and percentage code with inputs whose quotient is not a whole number."
  },
  "final-test-basics-eager-default": {
    title: "Function arguments are evaluated before the call",
    intro: "A method's default argument expression is not automatically lazy. Python evaluates load_remote before cache.get can decide whether it needs the value.",
    keyPoints: [
      "Use an explicit membership or sentinel check when constructing the fallback is expensive or has side effects.",
      "A lazy API must accept a callable or otherwise document deferred evaluation; an ordinary value argument cannot provide it."
    ],
    example: {
      code: `if key in cache:
    value = cache[key]
else:
    value = cache[key] = load_remote(key)`,
      explanation: "The remote call now occurs only on a genuine cache miss."
    },
    reviewLens: "Inspect defaults passed into get, setdefault, logging, and helper calls for expensive work that Python performs eagerly."
  },
  "final-test-basics-string-bool": {
    title: "Non-empty text is truthy, including false",
    intro: "bool parses emptiness, not human Boolean words. The strings false, no, and 0 all become True because they contain characters.",
    keyPoints: [
      "Normalize configuration text and compare it with an explicit accepted-value set.",
      "Reject unknown spellings instead of silently treating every non-empty value as enabled."
    ],
    example: {
      code: `raw = os.getenv("FEATURE_ON", "false").strip().lower()
if raw not in {"true", "false"}:
    raise ValueError("FEATURE_ON must be true or false")
feature_on = raw == "true"`,
      explanation: "The parser gives the two documented strings exact meanings and fails on typos."
    },
    reviewLens: "Flag bool applied to environment variables, query strings, or file text and ask which spellings the interface actually accepts."
  },

  // Level 2: Naming conventions
  "naming-builtins": {
    title: "A domain name is better than a shadowed built-in",
    intro: "Naming a local list hides Python's list constructor in that scope and says nothing about the values stored. One precise domain name solves both problems.",
    keyPoints: [
      "Avoid rebinding built-ins such as list, dict, set, id, and input when later code may need them.",
      "Name a collection for its contents or role, not merely its container type."
    ],
    example: {
      code: `active_names = [
    user.name for user in users if user.active
]
copied = list(active_names)`,
      explanation: "The local explains its contents while the list constructor remains available."
    },
    reviewLens: "Look for assignments to familiar built-ins and ask what domain fact a replacement name could reveal."
  },
  "naming-boolean": {
    title: "A Boolean name must describe when True occurs",
    intro: "Callers trust a predicate's name before reading its body. If is_disabled returns eligibility, a natural if statement reverses the access decision.",
    keyPoints: [
      "Prefer positive predicates that make a conditional read as a true sentence.",
      "When negatives are unavoidable, verify the function name, expression, and caller negation together."
    ],
    example: {
      code: `def can_sign_in(account):
    return account.active and not account.suspended

if can_sign_in(account):
    start_session(account)`,
      explanation: "The predicate and branch now agree on exactly what a True result permits."
    },
    reviewLens: "Read each Boolean call inside its if statement aloud; a contradiction between the name and branch is a review signal."
  },
  "naming-units": {
    title: "Units belong in numeric interfaces",
    intro: "An int annotation cannot distinguish seconds from milliseconds. A bare timeout lets two individually reasonable callers produce a thousand-fold error.",
    keyPoints: [
      "Put the source unit in parameter and configuration names.",
      "Convert once at the boundary where the receiving API changes units."
    ],
    example: {
      code: `def health(timeout_ms):
    timeout_seconds = timeout_ms / 1_000
    return client.get("/health", timeout=timeout_seconds)`,
      explanation: "Both the input contract and the conversion into the client's unit are visible."
    },
    reviewLens: "For every duration, size, rate, and currency amount, ask whether the name states the unit expected on both sides of the call."
  },
  "naming-domain": {
    title: "Intermediate names should record acquired state",
    intro: "Names such as data2 describe position, not meaning. A lifecycle name tells a reader which transformation has already happened.",
    keyPoints: [
      "Name each intermediate for the domain state it represents after that step.",
      "Keep useful inspection points when responders need to log or debug a transformation pipeline."
    ],
    example: {
      code: `normalized_order = normalize(raw_order)
taxed_invoice = calculate_tax(normalized_order)
return render(taxed_invoice)`,
      explanation: "Each name exposes both the object and the guarantee produced by the preceding operation."
    },
    reviewLens: "Flag numbered temporaries and generic data/result names when values pass through multiple domain states."
  },
  "naming-count-as-user": {
    title: "A name should reveal cardinality and type",
    intro: "A variable called user suggests a user object, but len returns an integer. That mismatch invites invalid attribute access and hides what population was counted.",
    keyPoints: [
      "Use a _count suffix for counts and keep the counted population in the name.",
      "Name related limits with the same domain qualifiers so comparisons are self-checking."
    ],
    example: {
      code: `active_user_count = len(active_users)
if active_user_count > plan.active_user_limit:
    reject_upgrade()`,
      explanation: "Both sides clearly represent counts of the same population."
    },
    reviewLens: "Compare a variable's noun with the expression that creates it; len, sum, and count calls should not produce object-shaped names."
  },
  "naming-hidden-side-effect": {
    title: "Queries and commands should not share one disguise",
    intro: "A get-shaped function looks safe to call while rendering or retrying. Hiding an email inside it can send duplicates from harmless preview paths.",
    keyPoints: [
      "Keep value construction or retrieval separate from irreversible external actions.",
      "Name commands with verbs that expose the effect, such as send, charge, or mark."
    ],
    example: {
      code: `invoice = build_invoice(order)
render_preview(invoice)       # no external effect

send_invoice(invoice)         # explicit command`,
      explanation: "The call site now reveals exactly where delivery occurs."
    },
    reviewLens: "Open helpers named get, find, validate, or property accessors and look for writes, network calls, messages, and durable state changes."
  },
  "naming-singular-collection": {
    title: "Plurality is part of the contract",
    intro: "A singular name for a many-item query obscures cardinality until a later loop. Precise singular and plural names prevent callers from guessing.",
    keyPoints: [
      "Use plural names for iterables that may contain multiple domain objects.",
      "Use a singular loop variable for one element so collection and item roles stay distinct."
    ],
    example: {
      code: `overdue_orders = repository.find_overdue(account_id)
for order in overdue_orders:
    notify(order)`,
      explanation: "The names communicate cardinality without requiring the reader to infer it from control flow."
    },
    reviewLens: "Compare repository method names, result names, and subsequent iteration to ensure all three tell the same singular-or-plural story."
  },
  "naming-ambiguous-date": {
    title: "Time names need a clock and timezone contract",
    intro: "expires and now do not reveal UTC, tenant-local time, or timezone awareness. A comparison can fail or be wrong even when both values are datetimes.",
    keyPoints: [
      "Name instants with an _at suffix and expose UTC or local semantics at boundaries.",
      "Compare timezone-aware values that have been normalized to the same timeline."
    ],
    example: {
      code: `from datetime import datetime, timezone

now_utc = datetime.now(timezone.utc)
is_expired = expires_at_utc <= now_utc`,
      explanation: "Both names and values declare the same aware UTC comparison contract."
    },
    reviewLens: "When two times meet, check their names, timezone awareness, source clock, and whether the boundary is inclusive."
  },
  "naming-partial-validity": {
    title: "Name a partial check for what it actually proves",
    intro: "is_valid sounds like a complete publish decision. A helper that checks only title and body must not imply authorization, policy, or workflow approval.",
    keyPoints: [
      "Scope predicate names to the exact invariant the implementation establishes.",
      "Compose independent content, permission, and policy checks at the decision boundary."
    ],
    example: {
      code: `def has_required_content(document):
    return bool(document.title and document.body)

can_publish = has_required_content(doc) and user.can_publish(doc)`,
      explanation: "The narrow helper no longer masquerades as the entire publication decision."
    },
    reviewLens: "Challenge broad names such as valid, safe, ready, or allowed by listing important checks the body does not perform."
  },
  "naming-mutation-contract": {
    title: "Transformation names should disclose mutation",
    intro: "A caller can reasonably expect normalize_tags to return a normalized value without reordering its input. In-place work needs an explicit ownership contract.",
    keyPoints: [
      "Return a new value for transformation-style APIs when callers retain the original.",
      "If mutation is intentional, use an _in_place name or another clear convention and document ownership."
    ],
    example: {
      code: `def normalized_tags(tags):
    return sorted(tags)

original = ["z", "a"]
normalized = normalized_tags(original)`,
      explanation: "The result is ordered while original remains under the caller's control."
    },
    reviewLens: "Match verbs such as normalize, sorted, filtered, and with_* against mutating methods inside the implementation."
  },
  "naming-generic-abbreviations": {
    title: "Money needs semantic names and units",
    intro: "Single-letter variables conceal a monetary conversion exactly where a factor-of-one-hundred mistake matters. Names should make the provider boundary auditable.",
    keyPoints: [
      "Carry the currency unit in amount names before and after conversion.",
      "Name provider outputs for their domain meaning instead of result or response when that meaning is known."
    ],
    example: {
      code: `amount_cents = order.total_dollars * 100
payment = gateway.charge(amount_cents)
return payment`,
      explanation: "The conversion and returned domain object can be checked without reconstructing v or p."
    },
    reviewLens: "At payment, size, and time boundaries, reject abbreviations that hide unit, domain object, or direction of conversion."
  },
  "naming-id-kind": {
    title: "An identifier name needs its entity namespace",
    intro: "UUID-shaped strings are interchangeable to Python even when one names a user and another an account. A bare id makes argument swaps invisible.",
    keyPoints: [
      "Name identifiers with their entity, such as user_id and account_id.",
      "Use keyword arguments at multi-ID boundaries to make order and meaning reviewable."
    ],
    example: {
      code: `repository.suspend(
    user_id=user_id,
    account_id=account_id,
)`,
      explanation: "The call site preserves each identifier's domain even when both runtime values are strings."
    },
    reviewLens: "Flag functions with multiple id-like values whose names or positional calls do not distinguish their entity types."
  },
  "bonus-naming": {
    title: "A duration without a unit is an incomplete value",
    intro: "The same number can mean seconds to one client and milliseconds to another. A neutral name allows both interpretations to look correct.",
    keyPoints: [
      "Choose one source unit and encode it in the variable name.",
      "Convert explicitly for each numeric client contract instead of relying on magnitude guesses."
    ],
    example: {
      code: `delay_ms = 5_000
seconds_client.wait(delay_ms / 1_000)
millis_client.wait(delay_ms)`,
      explanation: "Each call shows how the shared duration enters the receiving API's unit."
    },
    reviewLens: "Trace unitless literals into every client and ask whether identical numbers represent identical durations there."
  },
  "test-1-naming-unit": {
    title: "TTL parameters must name the adapter's unit",
    intro: "A storage adapter's ttl keyword does not state its numeric unit. The wrapper interface must carry that information so millisecond callers cannot pass through unchanged.",
    keyPoints: [
      "Name the wrapper parameter for the unit it accepts or use a unit-bearing type.",
      "Place conversion at a single documented boundary rather than scattering it among callers."
    ],
    example: {
      code: `def save(job, timeout_ms):
    ttl_seconds = timeout_ms / 1_000
    store.write(job, ttl=ttl_seconds)`,
      explanation: "The wrapper makes both the accepted unit and adapter unit visible."
    },
    reviewLens: "Inspect pass-through numeric parameters; generic wrappers often preserve names while quietly crossing unit systems."
  },
  "test-1-naming-negative-bool": {
    title: "Double negatives hide branch direction",
    intro: "not is_not_disabled forces readers to negate both the name and the condition. A positive predicate removes that mental reversal.",
    keyPoints: [
      "Name Boolean parameters for the behavior enabled by True.",
      "Branch directly on the positive value so call sites and implementation agree."
    ],
    example: {
      code: `def send(message, delivery_enabled):
    if delivery_enabled:
        deliver(message)`,
      explanation: "True now has one obvious effect, with no double-negation to decode."
    },
    reviewLens: "Count negative words and not operators around a predicate; more than one deserves a simpler positive formulation."
  },
  "test-1-naming-builtin-id": {
    title: "External IDs deserve an external name",
    intro: "A local named id both shadows Python's diagnostic helper and drops the identifier's namespace. Calling it external_id preserves two useful facts.",
    keyPoints: [
      "Avoid hiding a built-in when a domain-specific name is available.",
      "Keep external, internal, public, and provider identifier domains explicit."
    ],
    example: {
      code: `external_id = record.external_id
entity = repository.get(external_id)
logger.debug("object=%s", id(entity))`,
      explanation: "The repository key is clear and the built-in id remains callable for diagnostics."
    },
    reviewLens: "When id is rebound, determine which identifier domain the value belongs to and whether built-in access is later needed."
  },
  "test-1-naming-state": {
    title: "Lifecycle names expose completed checks",
    intro: "data2 does not say whether screening, normalization, or enrichment has happened. A state-bearing name records the guarantee downstream code relies on.",
    keyPoints: [
      "Name post-operation values with the state the operation established.",
      "Preserve separate names when pre- and post-state values are both useful during investigation."
    ],
    example: {
      code: `screened_order = screen_for_fraud(raw_order)
if screened_order.risk > limit:
    hold(screened_order)`,
      explanation: "The risk field is visibly read only after fraud screening."
    },
    reviewLens: "For each numbered temporary, ask what invariant became true at that assignment and put it in the name."
  },
  "test-1-naming-collection": {
    title: "Singular names prevent accidental iteration assumptions",
    intro: "A lookup that returns one account or None should have a singular result name. Plural naming suggests a collection and misleads future maintenance.",
    keyPoints: [
      "Align local plurality with the called function's return cardinality.",
      "Make optionality visible through the check or type contract, not by using a vague data suffix."
    ],
    example: {
      code: `user = repository.find_user(user_id)
if user is not None:
    notify(user)`,
      explanation: "The name and explicit None check describe one optional user."
    },
    reviewLens: "Compare singular find/get methods with plural locals and plural list methods with singular locals."
  },
  "test-1-naming-side-effect": {
    title: "Marking read is a command, not a getter detail",
    intro: "A get_notification call looks repeatable and read-only. Marking persistent state inside it makes logging, previews, and retries change user-visible behavior.",
    keyPoints: [
      "Expose durable writes in the API name or split them into a separate command.",
      "Keep retrieval safe to repeat unless the interface explicitly promises consumption."
    ],
    example: {
      code: `notification = repo.load(notification_id)
repo.mark_read(notification)
return notification`,
      explanation: "At the calling boundary, loading and marking can now be named and invoked as separate operations."
    },
    reviewLens: "Inspect getter-shaped functions for database saves, status transitions, acknowledgements, and outbound messages."
  },
  "test-2-naming-domain-id": {
    title: "Do not reuse a name across identifier domains",
    intro: "A customer-facing order number and an internal row ID may share a type but are not interchangeable. Reassignment to id hides the moment the domain changes.",
    keyPoints: [
      "Give each identifier namespace a stable, distinct name throughout the function.",
      "Avoid overwriting the source identifier when both values may be needed for logs or diagnostics."
    ],
    example: {
      code: `def load_order(order_number):
    internal_order_id = lookup_internal_id(order_number)
    return repo.get(internal_order_id)`,
      explanation: "The name transition mirrors the explicit lookup from public to internal identity."
    },
    reviewLens: "Flag reassignments where a variable keeps its name but changes from one ID namespace to another."
  },
  "test-2-naming-predicate": {
    title: "Predicate truth must match predicate wording",
    intro: "A threshold expression for continued eligibility cannot safely live behind is_blocked. Callers will naturally act on the opposite meaning.",
    keyPoints: [
      "Choose whether the function returns eligibility or blocked state, then align both name and expression.",
      "Test values just below and at the threshold to verify the intended truth transition."
    ],
    example: {
      code: `def can_sign_in(account):
    return account.failed_attempts < 5

assert not can_sign_in(account_with(5))`,
      explanation: "The positive name agrees with True below the lockout threshold."
    },
    reviewLens: "At Boolean helpers, inspect the exact input where the result flips and phrase what True means at that point."
  },
  "test-2-naming-command": {
    title: "Validation must not conceal a charge",
    intro: "Callers expect validation to inspect and report, not perform an irreversible payment. A command-shaped name is essential at a side-effect boundary.",
    keyPoints: [
      "Split pure validation from the external charge whenever callers may need either step independently.",
      "If one operation must do both, name it for the command and return the provider outcome."
    ],
    example: {
      code: `def charge_payment(payment):
    assert_valid(payment)
    return gateway.charge(payment)`,
      explanation: "The function name now warns every caller that invoking it moves money."
    },
    reviewLens: "Search validation, check, ensure, and get helpers for provider calls or durable writes that their names fail to announce."
  },
  "final-test-naming-rate-unit": {
    title: "A rate needs a numerator and a time window",
    intro: "retry_rate says what is counted but not per what interval. Per-second and per-minute inputs can both look reasonable while differing sixty-fold.",
    keyPoints: [
      "Encode the denominator in names such as retries_per_minute.",
      "Convert rates explicitly when crossing into an API with a different window."
    ],
    example: {
      code: `def configure(retries_per_minute):
    retries_per_second = retries_per_minute / 60
    limiter.set_rate(retries_per_second)`,
      explanation: "The conversion states both sides of the rate boundary."
    },
    reviewLens: "Treat rate, throughput, frequency, and quota names without a window as incomplete interface contracts."
  },
  "final-test-naming-owner": {
    title: "Resource names should expose ownership",
    intro: "client is too generic for the object that owns an open database connection. The name and construction boundary should make cleanup responsibility hard to miss.",
    keyPoints: [
      "Name concrete resources such as db_connection instead of generic client or resource.",
      "Make the owner and close boundary explicit through a context manager or lifecycle method."
    ],
    example: {
      code: `with connect_database() as db_connection:
    service = OrderService(db_connection)
    service.run()`,
      explanation: "The variable identifies the resource, and the with block identifies who closes it."
    },
    reviewLens: "For open connections, files, and sessions, locate the owning scope and check whether its names reveal the required cleanup."
  },

  // Level 3: Loops and boundaries
  "loops-last-item": {
    title: "range stops before its endpoint",
    intro: "range(n - 1) produces indexes only through n - 2. A one-item input therefore executes no loop body at all.",
    keyPoints: [
      "Iterate directly over values when the index is not part of the operation.",
      "Test empty, one-item, and multi-item collections to expose boundary omissions."
    ],
    example: {
      code: `for user in users:
    send_notice(user)`,
      explanation: "Direct iteration covers every element without manually recreating Python's index boundary."
    },
    reviewLens: "Translate each range stop into the final value it can emit and compare that with the collection's last valid index."
  },
  "loops-mutation": {
    title: "Removing from the traversed list shifts the iterator",
    intro: "Deleting the current element moves later elements left while the list iterator advances right. Adjacent matches can be skipped.",
    keyPoints: [
      "Build a filtered replacement when the goal is to retain items meeting a condition.",
      "Use slice assignment if callers must observe the same list object with updated contents."
    ],
    example: {
      code: `tokens[:] = [
    token for token in tokens if not token.expired
]`,
      explanation: "Filtering reads the old sequence completely, then replaces the original list's contents once."
    },
    reviewLens: "Flag append, remove, pop, insert, and del operations targeting the exact list named in the surrounding loop."
  },
  "loops-pagination": {
    title: "A pagination loop must advance its cursor",
    intro: "Fetching a next cursor is not enough; the next request must use it. An unchanged cursor repeats the same page and its side effects indefinitely.",
    keyPoints: [
      "Model pagination as fetch, process, terminate-or-advance in that order.",
      "Test that every non-final response changes the cursor before another request."
    ],
    example: {
      code: `cursor = None
while True:
    page = api.list_orders(cursor=cursor)
    save(page.orders)
    if not page.has_more:
        break
    cursor = page.next_cursor`,
      explanation: "Every continuing iteration is tied to the continuation returned by the page just processed."
    },
    reviewLens: "In cursor loops, locate the cursor read, the provider's next value, and the assignment connecting them."
  },
  "loops-pairs": {
    title: "Unique unordered pairs begin after the current item",
    intro: "Two full nested loops produce self-comparisons and both directions of every pair. Starting the inner index at i + 1 visits each unordered pair once.",
    keyPoints: [
      "Choose whether pairs are ordered or unordered before setting loop bounds.",
      "For n items, unique unordered pairs should produce n(n - 1) / 2 comparisons."
    ],
    example: {
      code: `for i, left in enumerate(services):
    for right in services[i + 1:]:
        compare(left, right)`,
      explanation: "The suffix excludes left and every service already paired with it."
    },
    reviewLens: "For nested loops over one collection, check self-pairs, reverse duplicates, and the expected comparison count."
  },
  "loops-inclusive-end": {
    title: "Inclusive date windows need one extra offset",
    intro: "The difference between equal dates is zero days, yet an inclusive one-day window still has one date to process. range(days + 1) reaches both ends.",
    keyPoints: [
      "Translate the written interval contract into explicit inclusive or exclusive boundaries.",
      "Use an equal start/end case to verify a single-day inclusive window."
    ],
    example: {
      code: `days = (end_day - start_day).days
for offset in range(days + 1):
    run_report(start_day + timedelta(days=offset))`,
      explanation: "Offsets start at zero and include the full date difference, so both boundary dates run."
    },
    reviewLens: "For time windows, write down whether each endpoint belongs and test the smallest legal interval."
  },
  "loops-zip-truncation": {
    title: "Ordinary zip hides length mismatches",
    intro: "zip ends when its shortest input ends. Extra recipients or templates disappear without an error.",
    keyPoints: [
      "Use zip(..., strict=True) when equal cardinality is part of the contract.",
      "If truncation is intentional, make that policy explicit rather than inheriting it accidentally."
    ],
    example: {
      code: `for recipient, template in zip(
    recipients, templates, strict=True
):
    send(recipient, template)`,
      explanation: "A mismatched input raises instead of silently dropping work."
    },
    reviewLens: "At every zip, ask what should happen to unmatched values from each iterable."
  },
  "loops-retry-count": {
    title: "Retries are work after the initial attempt",
    intro: "Three retries means up to four total calls: one initial attempt plus three repeats. Confusing retries with attempts changes the resilience policy.",
    keyPoints: [
      "Name settings max_retries or max_attempts according to the behavior they actually count.",
      "Raise the final transient failure or translate it after the last permitted call."
    ],
    example: {
      code: `for attempt in range(max_retries + 1):
    try:
        return remote.fetch()
    except TransientError:
        if attempt == max_retries:
            raise`,
      explanation: "The zero-based loop performs the initial call and exactly max_retries additional calls."
    },
    reviewLens: "Count concrete provider calls for zero and one configured retry, then inspect what escapes after exhaustion."
  },
  "loops-early-return": {
    title: "A return inside a loop may inspect only one item",
    intro: "Returning the current predicate exits on the first iteration whether it is true or false. An any-style contract must continue after early false values.",
    keyPoints: [
      "Return early only on the decisive condition, then place the opposite result after the loop.",
      "Include a test where the matching item appears second or later."
    ],
    example: {
      code: `def has_overdue(invoices):
    for invoice in invoices:
        if invoice.is_overdue:
            return True
    return False`,
      explanation: "A non-overdue first invoice no longer prevents inspection of later invoices."
    },
    reviewLens: "For returns in loop bodies, identify which iterations remain reachable after each possible first value."
  },
  "loops-dict-mutation": {
    title: "Dictionary key views are live",
    intro: "Iterating a dictionary walks a live view of its keys. Deleting a key changes the mapping size and invalidates that traversal.",
    keyPoints: [
      "Iterate over list(mapping) when controlled in-place deletion is required.",
      "Prefer constructing a filtered mapping when replacement ownership is acceptable."
    ],
    example: {
      code: `for key in list(cache):
    if cache[key].expired:
        del cache[key]`,
      explanation: "The loop walks a fixed key snapshot while mutations apply to the live cache."
    },
    reviewLens: "Inside mapping iteration, look for del, pop, clear, or insertion against that same mapping."
  },
  "loops-chunk-step": {
    title: "A chunk step must be positive",
    intro: "range rejects a zero step, while a negative step with increasing bounds yields no indexes. Both violate a forward batching contract.",
    keyPoints: [
      "Validate chunk_size > 0 before entering iteration.",
      "Fail with a configuration-specific message rather than leaking a low-level range error."
    ],
    example: {
      code: `if chunk_size <= 0:
    raise ValueError("chunk_size must be positive")

for start in range(0, len(items), chunk_size):
    yield items[start:start + chunk_size]`,
      explanation: "Every accepted step advances toward the end of the input."
    },
    reviewLens: "For configurable loop steps, test zero, negative, one, and larger-than-input values before reasoning about the body."
  },
  "loops-enumerate-offset": {
    title: "Display counters are not list indexes",
    intro: "enumerate(start=1) changes the reported counter, not the list's zero-based storage. Reusing that counter as an index selects the following row.",
    keyPoints: [
      "Use the row value already yielded by enumerate instead of indexing back into the collection.",
      "Keep one-based labels separate from zero-based coordinates when both are truly needed."
    ],
    example: {
      code: `for row_number, row in enumerate(rows, start=1):
    if invalid(row):
        rejected.append(row)
        log_bad_row(row_number)`,
      explanation: "The value drives processing and the one-based counter is used only for display."
    },
    reviewLens: "Flag an enumerate counter used to index the same collection, especially when start is not zero."
  },
  "loops-pagination-token": {
    title: "Pagination ends on the cursor contract",
    intro: "An empty page is not universally final; some APIs can return sparse pages with a continuation. The documented next-token field must drive both advancement and termination.",
    keyPoints: [
      "Use the provider's continuation field, not a similarly named current-token field.",
      "Terminate on the documented terminal cursor value unless the API explicitly defines empty items as completion."
    ],
    example: {
      code: `token = None
while True:
    page = api.list_events(token=token)
    yield from page.items
    token = page.next_token
    if token is None:
        break`,
      explanation: "Even an empty intermediate page advances when the provider supplies another token."
    },
    reviewLens: "Match response field names against provider documentation and separate data emptiness from cursor exhaustion."
  },
  "bonus-loops": {
    title: "Offsets must advance by consumed records",
    intro: "Loading up to one hundred records while adding one to the offset creates ninety-nine-record overlap. Progress must use the same unit as consumption.",
    keyPoints: [
      "Advance offset pagination by the actual number of records returned.",
      "Treat an unexpected empty batch before the declared total as a stalled-source condition."
    ],
    example: {
      code: `batch = load(offset, size=100)
if not batch:
    raise PaginationStalled(offset)
process(batch)
offset += len(batch)`,
      explanation: "The next offset begins immediately after the records actually processed."
    },
    reviewLens: "Compare cursor increments with batch size, returned length, and the provider's offset definition."
  },
  "test-1-loops-final-boundary": {
    title: "A strict loop condition excludes the final date",
    intro: "while day < end stops before end by definition. If both dates belong to the report, equality must still execute the body.",
    keyPoints: [
      "Use <= for an explicitly inclusive, monotonically advancing date loop.",
      "Validate or separately handle reversed intervals so inclusion does not hide invalid input."
    ],
    example: {
      code: `day = start
while day <= end:
    emit(day)
    day += timedelta(days=1)`,
      explanation: "The end date runs once, then the increment makes the condition false."
    },
    reviewLens: "Pair each < or <= boundary with the prose contract and the equal-endpoint test case."
  },
  "test-1-flow-loop-else": {
    title: "Loop else means no break occurred",
    intro: "A for-else block is not paired with an inner if. Its else suite runs after normal exhaustion, even if the inner condition was true many times.",
    keyPoints: [
      "Use break when finding a value should suppress the loop's else suite.",
      "Use an explicit aggregate such as all or a state variable when every item must still be examined."
    ],
    example: {
      code: `found_unhealthy = False
for server in servers:
    if not server.healthy:
        found_unhealthy = True
        alert(server)

if not found_unhealthy:
    alert("all healthy")`,
      explanation: "Every unhealthy server is still alerted, while explicit aggregate state suppresses the all-healthy message when any were found."
    },
    reviewLens: "Read for-else as if no break; verify that each intended found path actually breaks or records aggregate state."
  },
  "test-1-loops-remove-walking": {
    title: "Filter first, then replace",
    intro: "Removing elements while a list iterator advances can skip the item shifted into the current position. A two-phase filter avoids iterator invalidation.",
    keyPoints: [
      "Compute survivors without changing the source being traversed.",
      "Use tokens[:] = survivors when external code must retain the original list identity."
    ],
    example: {
      code: `survivors = [t for t in tokens if not t.expired]
tokens[:] = survivors`,
      explanation: "Traversal sees a stable list, and the final replacement removes every expired token."
    },
    reviewLens: "Use adjacent matching items as the counterexample for any loop that removes from its own list."
  },
  "test-1-loops-cursor-stall": {
    title: "Testing a next cursor does not store it",
    intro: "A loop can correctly recognize a terminal cursor yet still repeat non-final pages if it never assigns the continuation for the next fetch.",
    keyPoints: [
      "Assign next_cursor after processing every continuing page.",
      "Check that the next request consumes the response cursor, not the original input again."
    ],
    example: {
      code: `page = fetch_page(cursor)
process(page.items)
if page.next_cursor is None:
    break
cursor = page.next_cursor`,
      explanation: "The terminal test and the advancement use the same documented field."
    },
    reviewLens: "Trace the cursor value across two complete iterations; it should differ after any non-final page."
  },
  "test-1-flow-any-generator": {
    title: "Short-circuiting requires lazy inputs",
    intro: "any can stop at the first true value, but a list comprehension finishes all its work before any receives the list. A generator feeds checks one at a time.",
    keyPoints: [
      "Pass a generator expression to any or all when evaluating each item is expensive or effectful.",
      "Use a list only when all results are independently needed after the aggregate decision."
    ],
    example: {
      code: `return any(
    can_access(user, item) for item in items
)`,
      explanation: "Permission checks stop as soon as the first accessible item yields True."
    },
    reviewLens: "Look for any([...]) and all([...]); the brackets often defeat the short-circuiting the surrounding call suggests."
  },
  "test-1-loops-zip-truncation": {
    title: "Pairing contracts should reject missing partners",
    intro: "Default zip treats mismatched lengths as normal completion. When each recipient requires exactly one message, that behavior is silent loss.",
    keyPoints: [
      "Choose strict pairing when unmatched values indicate invalid configuration.",
      "For pre-3.10 environments, validate cardinality or use a sentinel-based pairing strategy."
    ],
    example: {
      code: `pairs = zip(recipients, messages, strict=True)
for recipient, message in pairs:
    send(recipient, message)`,
      explanation: "The iteration either covers every one-to-one pair or raises on mismatch."
    },
    reviewLens: "Ask whether the longer iterable's remainder may be discarded; if not, plain zip is the wrong contract."
  },
  "test-2-loops-final-batch": {
    title: "A batching loop must flush its remainder",
    intro: "Emitting only when len(batch) == size handles full batches but leaves a final partial batch in memory after iteration ends.",
    keyPoints: [
      "Flush a non-empty remainder after the source loop.",
      "Test counts of 0, size - 1, size, and size + 1 to cover every batch boundary."
    ],
    example: {
      code: `for event in events:
    batch.append(event)
    if len(batch) == size:
        emit(batch)
        batch = []

if batch:
    emit(batch)`,
      explanation: "All complete batches and the final smaller batch are emitted exactly once."
    },
    reviewLens: "After a loop accumulates a buffer, inspect the code after the loop for a non-empty flush path."
  },
  "test-2-flow-nested-break": {
    title: "break exits only the nearest loop",
    intro: "A break inside nested iteration stops the inner loop but the outer loop continues. Later batches can perform unwanted work after a match was found.",
    keyPoints: [
      "Return from a search helper when the first match should end the whole operation.",
      "Otherwise propagate explicit found state to the outer loop rather than assuming break crosses scopes."
    ],
    example: {
      code: `def find_account(batches, target):
    for batch in batches:
        for account in batch:
            if account.id == target:
                return account
    return None`,
      explanation: "return expresses the required exit from both loops and the function."
    },
    reviewLens: "At nested breaks, mark the exact loop exited and trace what the enclosing loops do next."
  },
  "test-2-loops-zero-chunk": {
    title: "Loop progress needs a positive invariant",
    intro: "With chunk_size equal to zero, the slice is empty and start never changes. The loop condition therefore stays true forever.",
    keyPoints: [
      "Validate a positive chunk size before any slicing or cursor update.",
      "Make the progress invariant explicit: each iteration must move start closer to len(items)."
    ],
    example: {
      code: `if chunk_size <= 0:
    raise ValueError("chunk_size must be positive")

while start < len(items):
    process(items[start:start + chunk_size])
    start += chunk_size`,
      explanation: "Every accepted configuration makes start increase toward termination."
    },
    reviewLens: "For while loops, identify the changing variable and prove that every continuing path changes it in the terminating direction."
  },
  "final-test-loops-delete-keys": {
    title: "Separate dictionary traversal from structural change",
    intro: "Deleting keys during direct dictionary iteration raises because the mapping's size changes beneath a live iterator. Cleanup can stop halfway.",
    keyPoints: [
      "Walk a stable key snapshot when deleting in place.",
      "Build a new mapping when replacement is simpler and callers do not require object identity."
    ],
    example: {
      code: `expired_ids = [
    sid for sid, session in sessions.items()
    if session.expired
]
for sid in expired_ids:
    del sessions[sid]`,
      explanation: "Discovery completes against stable state before deletion begins."
    },
    reviewLens: "Search mapping loops for structural writes and verify they target a snapshot or a different mapping."
  },
  "final-test-loops-repeated-token": {
    title: "A truthy cursor may still make no progress",
    intro: "A provider can return the same non-empty token repeatedly. A truthiness condition alone cannot distinguish forward pagination from a cycle.",
    keyPoints: [
      "Reject a next token equal to the request token or already seen in the current traversal.",
      "Fail with page context instead of silently dropping, duplicating, or looping over remote data."
    ],
    example: {
      code: `seen = set()
while token:
    if token in seen:
        raise PaginationCycle(token)
    seen.add(token)
    page = fetch(token)
    process(page.items)
    token = page.next_token`,
      explanation: "The guard detects both immediate stalls and longer cursor cycles."
    },
    reviewLens: "Beyond checking for an empty cursor, verify that every continuation is new within the traversal."
  },

  // Level 4: Functions and state
  "state-default-list": {
    title: "Default objects are created at definition time",
    intro: "A list literal in a function signature is allocated once, not once per call. Mutations therefore become invisible state shared by unrelated invocations.",
    keyPoints: [
      "Use an immutable sentinel such as None and allocate the list inside the call.",
      "Decide separately whether an explicitly supplied collection should be mutated or copied."
    ],
    example: {
      code: `def add_tag(tag, tags=None):
    owned_tags = [] if tags is None else list(tags)
    owned_tags.append(tag)
    return owned_tags`,
      explanation: "Omitted calls get fresh state, and supplied collections remain caller-owned in this non-mutating contract."
    },
    reviewLens: "Inspect constructed defaults in signatures and trace whether the body mutates or returns the same object."
  },
  "state-sort": {
    title: "list.sort mutates; sorted returns a new list",
    intro: "A function named sorted_tasks suggests a transformed result, yet list.sort changes the caller's ordering. Python provides separate APIs for these two ownership contracts.",
    keyPoints: [
      "Use sorted(iterable, key=...) when the original order must survive.",
      "Use list.sort only when in-place mutation is explicit and the caller owns that decision."
    ],
    example: {
      code: `def sorted_tasks(tasks):
    return sorted(tasks, key=lambda task: task.priority)`,
      explanation: "The returned list is ordered while tasks keeps its original sequence."
    },
    reviewLens: "Compare transformation-style function names with mutating list methods such as sort, reverse, and extend."
  },
  "state-tenant-cache": {
    title: "A cache key must contain the full lookup identity",
    intro: "If user IDs are unique only inside a tenant, user_id alone cannot identify a cached profile. Missing tenant context can return one tenant's data to another.",
    keyPoints: [
      "Build cache keys from every dimension required to make the underlying lookup unique.",
      "Apply the same tenant scope to invalidation, TTL refresh, and metrics labels."
    ],
    example: {
      code: `key = (tenant_id, user_id)
if key not in profile_cache:
    profile_cache[key] = load(tenant_id, user_id)
return profile_cache[key]`,
      explanation: "Equal user IDs in different tenants now occupy different cache entries."
    },
    reviewLens: "Compare each cache key with the complete argument list of the function that produces the cached value."
  },
  "state-time-default": {
    title: "A clock call in a signature freezes time",
    intro: "datetime.now() in a default expression runs when the def statement executes. Every omitted call can then reuse one import-time timestamp.",
    keyPoints: [
      "Default to None and call the clock inside the function for per-call time.",
      "Inject an explicit timestamp or clock when tests need deterministic control."
    ],
    example: {
      code: `def audit_event(message, created_at=None):
    if created_at is None:
        created_at = datetime.now(timezone.utc)
    return {"message": message, "created_at": created_at}`,
      explanation: "Omitted calls read the current clock, while tests can still supply a fixed instant."
    },
    reviewLens: "Flag clock, random, I/O, and constructor calls in default arguments; determine when the value is supposed to refresh."
  },
  "functions-late-binding": {
    title: "Closures capture variables, not loop snapshots",
    intro: "A lambda created in a loop looks up the loop variable when invoked. After iteration, every callback can therefore see the final value.",
    keyPoints: [
      "Bind the current value as a default argument or create a factory with its own local scope.",
      "Test callbacks after the loop finishes, because immediate invocation hides late binding."
    ],
    example: {
      code: `handlers = [
    lambda queue=queue: consume(queue)
    for queue in queue_names
]`,
      explanation: "Each default argument is evaluated while its callback is created, preserving that queue."
    },
    reviewLens: "Inspect deferred functions created in loops for free references to the loop variable."
  },
  "functions-global-tenant": {
    title: "Process globals cannot hold request identity",
    intro: "Concurrent requests share module globals. One request can replace current_tenant while another is still using it.",
    keyPoints: [
      "Pass tenant identity explicitly through request-scoped calls whenever practical.",
      "A lock around assignment alone does not preserve the value for the rest of a request."
    ],
    example: {
      code: `def load_user(tenant_id, user_id):
    return db.get(
        tenant_id=tenant_id,
        user_id=user_id,
    )`,
      explanation: "The database query receives identity from its own call rather than mutable process state."
    },
    reviewLens: "Trace request-specific globals across every await, thread switch, callback, and later read."
  },
  "functions-cached-mutable": {
    title: "Caches preserve object identity as well as value",
    intro: "lru_cache returns the same cached object for a key. If that object is a list, one caller's mutation changes what every later caller receives.",
    keyPoints: [
      "Cache immutable tuples, frozensets, or immutable domain values where possible.",
      "Return a defensive copy when callers require a mutable working collection."
    ],
    example: {
      code: `@lru_cache
def cached_permissions(role):
    return tuple(load_permissions(role))

allowed = list(cached_permissions("editor"))`,
      explanation: "The authoritative cached tuple cannot be changed by local filtering."
    },
    reviewLens: "For cached functions returning containers, look at every caller mutation rather than only the cache implementation."
  },
  "functions-captured-config": {
    title: "Defaults capture configuration when the function is defined",
    intro: "A default such as region=DEFAULT_REGION keeps the object bound during definition. Reassigning the module setting later does not update that default.",
    keyPoints: [
      "Resolve dynamic configuration inside the call when omission should mean use the current setting.",
      "Preserve an explicit caller override by checking against None rather than truthiness."
    ],
    example: {
      code: `def route(order, region=None):
    if region is None:
        region = current_region()
    return send(order, region)`,
      explanation: "Each omitted call resolves the current configuration; supplied regions remain unchanged."
    },
    reviewLens: "Compare the lifetime of every default value with the lifetime promised by configuration reloads and tests."
  },
  "functions-property-side-effect": {
    title: "Property reads should behave like local attribute access",
    intro: "Templates and logs may read a property many times. Hiding remote I/O and persistence behind that syntax creates repeated latency and writes.",
    keyPoints: [
      "Keep properties cheap, local, and free of surprising durable side effects.",
      "Expose refresh or synchronization as an explicit command with observable failure behavior."
    ],
    example: {
      code: `@property
def balance(self):
    return self._balance

def refresh_balance(self):
    self._balance = bank.fetch_balance(self.id)
    repository.save(self)`,
      explanation: "Reading balance is predictable; callers deliberately choose when to contact the bank and write."
    },
    reviewLens: "Open property bodies and flag network calls, database writes, sleeps, locks, and other work callers cannot see at the access site."
  },
  "functions-generator-reuse": {
    title: "Validation advances a streaming input",
    intro: "any may consume one item or the entire generator. Passing that same generator to persistence afterward sends only whatever remains.",
    keyPoints: [
      "Materialize under a known size bound when validation and storage both require the complete sequence.",
      "For unbounded streams, design one-pass validation and persistence instead of attempting reuse."
    ],
    example: {
      code: `checked = list(events)
if any(event.invalid for event in checked):
    raise ValueError("invalid event")
repository.save_all(checked)`,
      explanation: "Both consumers see the same complete bounded collection."
    },
    reviewLens: "Count how many times an iterable parameter is consumed and verify whether its declared type guarantees repeatability."
  },
  "functions-internal-list": {
    title: "Returning an internal list transfers mutation power",
    intro: "A leading underscore does not protect a list once the exact object is returned. Callers can append, remove, or reorder state without registry validation.",
    keyPoints: [
      "Return an immutable view such as a tuple when callers only need to inspect values.",
      "Route authorized changes through methods that enforce the class invariant."
    ],
    example: {
      code: `class Registry:
    def plugins(self):
        return tuple(self._plugins)

    def register(self, plugin):
        self._validate(plugin)
        self._plugins.append(plugin)`,
      explanation: "Reading cannot mutate internal storage, while registration preserves the validation boundary."
    },
    reviewLens: "When an accessor returns a mutable field, check whether the caller can bypass every method intended to control it."
  },
  "functions-unclosed-resource": {
    title: "Resource cleanup must not depend on garbage collection",
    intro: "A returned line does not guarantee the file object is closed promptly across Python implementations. Long-lived workers can accumulate descriptors.",
    keyPoints: [
      "Use a context manager so cleanup runs on normal return and exceptions.",
      "Place ownership in the narrowest scope that fully uses the resource."
    ],
    example: {
      code: `def first_line(path):
    with open(path, encoding="utf-8") as handle:
        return handle.readline()`,
      explanation: "Exiting the with block deterministically closes the descriptor before the function returns."
    },
    reviewLens: "For each open, connect, acquire, or begin call, locate a guaranteed close, release, or rollback path."
  },
  "bonus-state": {
    title: "pop is a read plus a mutation",
    intro: "An accessor-shaped helper that calls pop removes data from the caller's dictionary. A second reader then sees a different payload.",
    keyPoints: [
      "Use indexing when the key is required and should remain present.",
      "Use get when absence is permitted, with an explicit default that matches the contract."
    ],
    example: {
      code: `def token_from(payload):
    return payload["token"]

token = token_from(payload)
assert "token" in payload`,
      explanation: "Reading the token no longer consumes caller-owned state."
    },
    reviewLens: "Search getters and extractors for pop, del, clear, or mutating method calls on their arguments."
  },
  "test-2-state-mutable-default": {
    title: "Validation results must be request-owned",
    intro: "A default error list persists across calls, so one payload can inherit another payload's messages. Validation output must start from fresh state.",
    keyPoints: [
      "Allocate an errors list inside each omitted call.",
      "If callers supply a collector, make the mutation contract explicit rather than accidental."
    ],
    example: {
      code: `def validate(payload, errors=None):
    if errors is None:
        errors = []
    if not payload:
        errors.append("missing")
    return errors`,
      explanation: "Independent calls no longer share validation history."
    },
    reviewLens: "Call the function twice with omitted collection arguments and check whether the second result contains the first call's data."
  },
  "test-2-state-tenant-global": {
    title: "Request scope cannot be simulated with one global",
    intro: "Resetting a global after work does not prevent another request from overwriting it during the work. The entire read path needs request-owned tenant context.",
    keyPoints: [
      "Pass tenant context explicitly or use a correctly propagated request-local mechanism.",
      "Avoid fixes that protect only assignment while leaving later reads shared."
    ],
    example: {
      code: `def handle(request):
    return load_orders(tenant_id=request.tenant_id)

def load_orders(tenant_id):
    return repo.list_orders(tenant_id=tenant_id)`,
      explanation: "Each call carries its own tenant through to the data boundary."
    },
    reviewLens: "Interleave two tenant requests mentally between every global write and read; any mixed result exposes the flaw."
  },
  "test-2-state-late-binding": {
    title: "Bind callback arguments while registering",
    intro: "Callbacks run after the registration loop, when user_id contains its final value. Each callback needs its own bound identifier.",
    keyPoints: [
      "Use a default argument for a simple immutable value or a factory for richer callback state.",
      "Assert the sequence of callback outputs, not merely the number of callbacks created."
    ],
    example: {
      code: `callbacks = []
for user_id in user_ids:
    callbacks.append(
        lambda user_id=user_id: notify(user_id)
    )`,
      explanation: "The default captures the current identifier at callback creation time."
    },
    reviewLens: "In deferred loop callbacks, distinguish variables resolved now from free variables resolved when invoked."
  },
  "final-test-state-cached-list": {
    title: "One mutable cache result becomes shared global state",
    intro: "A cache keeps and returns the list object itself. clear on one caller's result empties the authoritative value for later callers.",
    keyPoints: [
      "Store immutable cache values when the cache is authoritative.",
      "Create mutable working copies outside the cached function for caller-specific edits."
    ],
    example: {
      code: `@cache
def enabled_regions():
    return tuple(load_regions())

local_regions = list(enabled_regions())`,
      explanation: "The cached tuple is stable while each caller can modify a private list."
    },
    reviewLens: "Track whether cached return values expose append, clear, update, or attribute mutation to callers."
  },
  "final-test-state-frozen-time": {
    title: "Per-call timestamps belong inside the call",
    intro: "The def statement evaluates datetime.now() once. Import-time defaults make events created hours later carry the same timestamp.",
    keyPoints: [
      "Use None to request a current per-call timestamp.",
      "Prefer an aware clock and allow explicit injection for replay and tests."
    ],
    example: {
      code: `def create_event(created_at=None):
    if created_at is None:
        created_at = datetime.now(timezone.utc)
    return Event(created_at=created_at)`,
      explanation: "The clock runs at event creation rather than module import."
    },
    reviewLens: "Look for evaluated timestamps in signatures and class definitions where a fresh value is expected later."
  },

  // Level 5: Error handling
  "errors-swallow": {
    title: "Failure must not become valid-looking configuration",
    intro: "Catching Exception and returning an empty dictionary collapses missing files, invalid JSON, and programming defects into apparent success. Startup then proceeds without trustworthy billing settings.",
    keyPoints: [
      "Catch only failures the boundary understands and can translate with useful context.",
      "Preserve a distinct failure channel when empty data is also a valid result."
    ],
    example: {
      code: `def load_config(path):
    try:
        with open(path) as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError) as error:
        raise ConfigError(path) from error`,
      explanation: "Expected load failures stop startup with the path and original cause intact."
    },
    reviewLens: "At broad except blocks, compare the fallback value with legitimate success values and list the unrelated defects being hidden."
  },
  "errors-retry-all": {
    title: "Retry policy starts with error classification",
    intro: "Backoff cannot make an invalid address or code defect succeed. Retrying every exception wastes capacity and can hide the final cause.",
    keyPoints: [
      "Retry only documented transient failures and fail fast on permanent or unexpected errors.",
      "After the final permitted transient failure, re-raise or translate it rather than falling through."
    ],
    example: {
      code: `for attempt in range(max_attempts):
    try:
        return provider.send(message)
    except TransientProviderError:
        if attempt == max_attempts - 1:
            raise
        time.sleep(backoff(attempt))`,
      explanation: "Only recoverable provider failures enter the bounded retry path, and exhaustion remains visible."
    },
    reviewLens: "For each caught type, state what can change before the next attempt and what exception escapes after the loop."
  },
  "errors-finally-return": {
    title: "return in finally overrides the active outcome",
    intro: "A finally suite runs while Python is propagating a return or exception. Returning there replaces that outcome and can report success after execute failed.",
    keyPoints: [
      "Use finally for cleanup that must run regardless of outcome.",
      "Put success returns in try or after cleanup, never in a finally suite."
    ],
    example: {
      code: `def process(job):
    try:
        execute(job)
    finally:
        release(job)
    return "finished"`,
      explanation: "Cleanup always runs, but an execute exception still propagates instead of being replaced."
    },
    reviewLens: "Treat return, break, continue, and raise inside finally as outcome-changing control flow and trace what they suppress."
  },
  "errors-context": {
    title: "Translate errors without severing their cause",
    intro: "A domain exception can add an order ID while retaining the repository failure beneath it. Explicit chaining records that causal relationship in the traceback.",
    keyPoints: [
      "Catch the lower-level exception as a value and raise the domain error from it.",
      "Include stable domain context such as the order ID without exposing sensitive object representations."
    ],
    example: {
      code: `try:
    repository.save(order)
except DatabaseError as error:
    raise OrderSaveError(order.id) from error`,
      explanation: "Callers receive a stable boundary error while operators can inspect the original database cause."
    },
    reviewLens: "When an except block raises a new exception, check that domain context and an explicit cause both survive."
  },
  "errors-bare-except": {
    title: "Bare except catches process-control signals",
    intro: "A bare except catches BaseException subclasses, including KeyboardInterrupt and SystemExit. A worker that intends to skip malformed data may become difficult to stop.",
    keyPoints: [
      "Catch the narrow message-level exception the handler can safely skip.",
      "Let cancellation, shutdown, memory, and unexpected programmer failures propagate according to their own policy."
    ],
    example: {
      code: `try:
    process(message)
except MalformedMessageError as error:
    logger.warning(
        "message skipped",
        extra={"message_id": message.id, "reason": str(error)},
    )`,
      explanation: "Only the anticipated bad-message case is converted into a skip."
    },
    reviewLens: "Flag bare except and ask which exact failure the code can recover from without corrupting control flow."
  },
  "errors-raise-traceback": {
    title: "Bare raise preserves the active traceback",
    intro: "Inside an except block, raise re-propagates the current exception with its existing traceback. raise error retains the original frames but adds the handler as a new raise point.",
    keyPoints: [
      "Use bare raise when logging and propagating the same exception unchanged.",
      "Use raise NewError(...) from error only when deliberately translating at a boundary."
    ],
    example: {
      code: `try:
    repository.save(order)
except DatabaseError:
    logger.exception("save failed", extra={"order_id": order.id})
    raise`,
      explanation: "The log adds context while the original exception and traceback continue unchanged."
    },
    reviewLens: "Inside handlers, distinguish re-raising the current exception from raising a named exception object or a new translated type."
  },
  "errors-partial-transaction": {
    title: "Related writes need one atomic outcome",
    intro: "If order insertion succeeds and inventory reservation fails, the system can expose half of a promised joint change. A transaction must define both commit and rollback.",
    keyPoints: [
      "Place database effects that share an invariant inside one transaction when they share a transactional store.",
      "For external systems, use a durable coordination design rather than pretending a local transaction covers them."
    ],
    example: {
      code: `with repository.transaction():
    repository.insert(order)
    repository.reserve_inventory(order.items)`,
      explanation: "The context commits only after both repository operations succeed and rolls back either on failure."
    },
    reviewLens: "At multi-step writes, stop after each line and ask what durable state remains if the next line raises."
  },
  "errors-timeout-meaning": {
    title: "Timeout means unknown, not absent",
    intro: "A not-found response establishes absence; a timeout establishes that no answer arrived in time. Mapping both to CustomerNotFound changes whether clients retry.",
    keyPoints: [
      "Translate provider failures according to their semantics, not merely where they were caught.",
      "Keep unavailable or timeout outcomes distinct from authoritative empty and not-found outcomes."
    ],
    example: {
      code: `try:
    return provider.fetch(customer_id)
except ProviderNotFound as error:
    raise CustomerNotFound(customer_id) from error
except ProviderTimeout as error:
    raise CustomerServiceUnavailable() from error`,
      explanation: "Clients can now apply different retry behavior to absence and uncertainty."
    },
    reviewLens: "For grouped exceptions, verify that every member implies the same facts and deserves the same client behavior."
  },
  "errors-gather-results": {
    title: "return_exceptions turns failures into list elements",
    intro: "asyncio.gather with return_exceptions=True completes with a mixed list of values and exception objects. Downstream code must not interpret that list as all-success.",
    keyPoints: [
      "Let gather raise when the batch contract requires every operation to succeed.",
      "If partial results are intentional, inspect every slot and define completion from the collected outcomes."
    ],
    example: {
      code: `results = await asyncio.gather(
    *(upload(file) for file in files)
)
mark_complete(results)`,
      explanation: "A failed upload prevents the unconditional completion call."
    },
    reviewLens: "Whenever return_exceptions=True appears, follow exception objects through the result-processing path."
  },
  "errors-permission-fallback": {
    title: "Fallbacks must distinguish absence from denial",
    intro: "A public fallback is safe only for an explicit private-not-found outcome. Authorization and storage failures must not open an alternate data path.",
    keyPoints: [
      "Catch only the precise absence result that authorizes the fallback.",
      "Propagate permission denials and infrastructure failures without returning public data."
    ],
    example: {
      code: `try:
    return private_store.read(user, document_id)
except PrivateDocumentNotFound:
    return public_store.summary(document_id)`,
      explanation: "Only confirmed absence activates the public summary path."
    },
    reviewLens: "At security-sensitive fallbacks, enumerate every caught exception and ask whether it truly grants permission for the alternate source."
  },
  "errors-non-idempotent-retry": {
    title: "A timeout leaves side-effect completion uncertain",
    intro: "The provider may apply a refund before the response times out. Repeating the call as a new operation can apply the money movement again.",
    keyPoints: [
      "Attach one stable idempotency key to every attempt for the same logical refund.",
      "Reconcile ambiguous outcomes with provider state instead of assuming timeout means no effect."
    ],
    example: {
      code: `operation_id = refund_request.id
provider.refund(
    payment_id,
    amount,
    idempotency_key=operation_id,
)`,
      explanation: "Retries carrying the same operation ID refer to one provider-side refund."
    },
    reviewLens: "Before retrying a write, ask whether the previous attempt could have succeeded without returning and how duplicates are prevented."
  },
  "errors-lost-cause": {
    title: "Domain errors should retain diagnostic evidence",
    intro: "Replacing DatabaseError with OrderSaveError gives callers a useful abstraction. Without explicit chaining, the lower-level cause is harder to traverse and report consistently.",
    keyPoints: [
      "Use raise DomainError(...) from error for intentional boundary translation.",
      "Keep stable business identifiers in the domain error while preserving the original traceback as __cause__."
    ],
    example: {
      code: `try:
    repository.save(order)
except DatabaseError as error:
    raise OrderSaveError(order_id=order.id) from error`,
      explanation: "The exception chain records both the operation that failed and the repository evidence."
    },
    reviewLens: "Inspect every new raise inside except and verify that the caught exception is either intentionally chained or intentionally suppressed with a documented reason."
  },
  "bonus-errors": {
    title: "Cleanup failure can replace the original exception",
    intro: "If both upload and close raise, Python normally propagates the later close error. The failure that caused cleanup may disappear from the primary traceback.",
    keyPoints: [
      "Make cleanup reliable and preserve an active primary exception when cleanup also fails.",
      "Log, attach, or group the cleanup failure according to the runtime's error-reporting policy rather than silently losing either failure."
    ],
    example: {
      code: `primary_error = None
try:
    upload(file)
except BaseException as error:
    primary_error = error
    raise
finally:
    try:
        connection.close()
    except Exception:
        if primary_error is None:
            raise
        logger.exception("cleanup also failed")`,
      explanation: "A lone close failure still propagates; when upload already failed, that original remains primary and cleanup evidence is logged."
    },
    reviewLens: "Audit finally blocks and context-manager exits for operations that can raise while another exception is already active."
  },
  "test-2-errors-false-empty": {
    title: "An empty result is not an error channel",
    intro: "Returning [] for a service failure makes operational failure indistinguishable from a successful query with no orders. Callers can report false success.",
    keyPoints: [
      "Reserve the normal result type for successful responses, including legitimate emptiness.",
      "Raise or return a typed outcome for failures the caller must handle differently."
    ],
    example: {
      code: `def list_orders():
    try:
        return client.list_orders()
    except ServiceUnavailable as error:
        raise OrderServiceUnavailable() from error`,
      explanation: "An empty list still means success; unavailable remains a distinct failure."
    },
    reviewLens: "Compare except fallbacks with valid empty, zero, None, and false results from the success path."
  },
  "test-2-errors-retry-all": {
    title: "Permanent credential errors should fail immediately",
    intro: "No delay can repair invalid credentials without a configuration change. Blanket retries lengthen failure and can obscure the actionable cause.",
    keyPoints: [
      "Retry explicit transient errors such as connection resets or provider throttling.",
      "Surface authentication, validation, and programmer errors on the first attempt."
    ],
    example: {
      code: `try:
    return client.fetch()
except AuthenticationError:
    raise
except TransientNetworkError:
    schedule_retry()`,
      explanation: "Each class follows the recovery path that can actually change its outcome."
    },
    reviewLens: "For each retry catch, name the external condition expected to improve before the next attempt."
  },
  "test-2-errors-lost-cause": {
    title: "from None deliberately deletes causal context",
    intro: "raise ... from None suppresses the displayed lower-level cause. That can simplify user-facing output, but it is wrong when operators need the database evidence.",
    keyPoints: [
      "Chain the domain error from the caught error when diagnostics require the underlying failure.",
      "Use from None only as an explicit boundary policy after preserving needed evidence elsewhere."
    ],
    example: {
      code: `try:
    repository.save(order)
except DatabaseError as error:
    raise OrderError(
        f"save failed for {order.id}"
    ) from error`,
      explanation: "The domain message adds order context and the database error remains its cause."
    },
    reviewLens: "Treat from None as information deletion and verify that the suppressed cause is truly unnecessary for diagnosis."
  },
  "final-test-errors-return-value": {
    title: "Do not return exceptions through the success type",
    intro: "A function promising Account or raising on failure must not return DatabaseError as if it were an account. Callers will access fields or cache the failure as valid data.",
    keyPoints: [
      "Raise the original failure or translate it into a declared domain exception.",
      "Use an explicit result type only when callers are designed to branch on success and failure values."
    ],
    example: {
      code: `def load(account_id):
    try:
        return repo.get(account_id)
    except DatabaseError as error:
        raise AccountLoadError(account_id) from error`,
      explanation: "Every normal return is still an account; failures travel through the exception channel."
    },
    reviewLens: "In except blocks, flag return error, return None, or empty fallbacks when those values overlap the function's successful contract."
  },
  "final-test-errors-partial-write": {
    title: "A joint invariant needs atomic or durable coordination",
    intro: "Saving a reduced balance before appending its ledger entry can leave money state without its required audit record. Reordering alone only reverses which half can survive.",
    keyPoints: [
      "Use one atomic transaction when both writes live in the same transactional system.",
      "Across systems, use a durable pattern such as an outbox, idempotent workflow, or compensating state machine."
    ],
    example: {
      code: `with repo.transaction():
    account.balance -= amount
    repo.save(account)
    repo.append_ledger(account.id, amount)`,
      explanation: "Both local writes commit together or roll back together when an exception occurs."
    },
    reviewLens: "Write the invariant in one sentence, then inject failure between each pair of writes and check whether the sentence remains true."
  }
};
