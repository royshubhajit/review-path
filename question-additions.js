function wrong(text, feedback) {
  return { text, feedback };
}

export const QUESTION_ADDITIONS = {
  1: [
    {
      id: "basics-chained-range",
      title: "A chained comparison with the wrong middle",
      context: "A score is valid only when it is between the configured minimum and maximum.",
      code: "def valid_score(score, minimum, maximum):\n    return score >= minimum <= maximum",
      question: "Which review identifies the behavioral defect?",
      hint: "Expand the chained comparison into the two comparisons Python actually evaluates.",
      answer: "score is never compared with maximum, so oversized values pass. Compare the value with both bounds: minimum <= score <= maximum.",
      distractors: [
        wrong("Replace the chained expression with min(score, maximum) >= minimum so values above the maximum are clamped before validation.", "Clamping changes invalid input into valid input. Validation should reject a score above the maximum rather than silently rewriting the value."),
        wrong("Convert all three values to float before comparing so integer and decimal configuration values follow one numeric comparison path.", "Python already compares compatible integer and floating-point values numerically. Conversion does not add the missing upper-bound comparison."),
        wrong("Check minimum < maximum in a separate guard, then retain the current chained comparison for validating each incoming score.", "A configuration guard is useful, but the current chain still accepts every score above maximum because score is never compared with that bound.")
      ],
      correctIndex: 0,
      explanation: "Python comparison chains reuse the middle operand. Here the middle operand is minimum, so maximum is compared with minimum rather than with score.",
      principle: "Rewrite every chained comparison as separate Boolean clauses during review and verify that each boundary is compared with the intended value. Chaining is concise only when the shared middle operand represents the value being bounded.",
      correctedCode: "def valid_score(score, minimum, maximum):\n    return minimum <= score <= maximum"
    },
    {
      id: "basics-config-zero",
      title: "A configuration value erased by or",
      context: "A zero-second delay intentionally disables throttling for an internal test environment.",
      code: "def throttle_delay(config):\n    return config.get(\"delay_seconds\") or 30",
      question: "What is the strongest review comment?",
      hint: "Ask whether every falsy value means the key was absent.",
      answer: "The or fallback replaces explicit 0 with 30. Default only when the key is absent or its value is None, as the contract defines.",
      distractors: [
        wrong("Require delay_seconds to be positive in every environment so the current or fallback can safely normalize zero to the default delay.", "That changes the stated contract: zero deliberately disables throttling in the test environment and must not be treated as invalid."),
        wrong("Use config.setdefault('delay_seconds', 30) and return its result so the default is stored for later calls as well as returned here.", "setdefault preserves an existing zero, but it also mutates caller-owned configuration merely to read a value, creating an unnecessary side effect."),
        wrong("Cast the retrieved value with int before applying or so string and numeric delay settings produce the same return type.", "After conversion, integer zero is still falsy and will still be replaced by 30. Type normalization does not repair the missing-value check.")
      ],
      correctIndex: 2,
      explanation: "The Boolean or operator selects the fallback for any falsy value, including the valid numeric value zero.",
      principle: "Defaulting logic must distinguish absence from legitimate falsy data such as zero, False, and empty collections. Check the exact missing condition defined by the contract instead of using a broad Boolean shortcut.",
      correctedCode: "def throttle_delay(config):\n    delay = config.get(\"delay_seconds\")\n    return 30 if delay is None else delay"
    },
    {
      id: "basics-shallow-copy",
      title: "The nested value still aliases",
      context: "Adding an experimental region must not modify the shared base configuration.",
      code: "def with_region(base, region):\n    result = base.copy()\n    result[\"routing\"][\"regions\"].append(region)\n    return result",
      question: "Which comment catches the ownership problem?",
      hint: "A dictionary copy duplicates only the outer container.",
      answer: "dict.copy leaves routing and regions shared, so this call mutates the base configuration. Rebuild the mutable path before appending.",
      distractors: [
        wrong("Replace append with list concatenation on the current nested list because concatenation never mutates either dictionary object directly.", "Assigning a new concatenated list could work only if it is written back to a copied routing dictionary; the current nested routing object is still shared."),
        wrong("Freeze the returned dictionary with MappingProxyType so callers cannot add another region after this helper completes.", "Making the return read-only does not undo the mutation already made through the nested list shared with the base configuration."),
        wrong("Use base.copy twice before the append so Python recursively duplicates both the routing dictionary and every collection below it.", "Calling shallow copy twice still does not recursively clone nested objects. The copied outer dictionaries would continue to reference the same routing value.")
      ],
      correctIndex: 1,
      explanation: "A shallow dictionary copy creates a new outer mapping but preserves references to its nested dictionaries and lists.",
      principle: "When copying nested mutable data, identify the exact mutation path and establish ownership at every mutable level along that path. A shallow copy protects only the outer container and is insufficient when a nested value will change.",
      correctedCode: "def with_region(base, region):\n    return {\n        **base,\n        \"routing\": {\n            **base[\"routing\"],\n            \"regions\": [*base[\"routing\"][\"regions\"], region],\n        },\n    }"
    },
    {
      id: "basics-exhausted-iterator",
      title: "The iterator consumed twice",
      context: "The function must return every error event and also report how many it found.",
      code: "def collect_errors(events):\n    errors = filter(lambda event: event.failed, events)\n    count = sum(1 for _ in errors)\n    return count, list(errors)",
      question: "What should block this implementation?",
      hint: "Track the position of the filter iterator after sum finishes.",
      answer: "sum consumes the filter iterator, so list(errors) is empty. Materialize once when both count and values are required, or count the resulting list.",
      distractors: [
        wrong("Replace filter with map so the function can traverse the transformed event stream once for the count and again for the returned list.", "map also returns a one-pass iterator in Python 3, and it would transform every event rather than select only failed events."),
        wrong("Call iter(errors) before each consumer so sum and list receive independent iterators over the same filtered event sequence.", "iter called on an iterator returns that same iterator at its current position; it does not rewind the exhausted source or create a new sequence."),
        wrong("Move list(errors) into the return expression after count so Python evaluates both values together without advancing the iterator between them.", "Tuple expression evaluation is still left to right. The count is already computed and the iterator already exhausted before list executes.")
      ],
      correctIndex: 3,
      explanation: "filter returns an iterator. Counting it consumes every item, leaving no values for the subsequent list conversion.",
      principle: "Treat iterators as consumable streams unless their type explicitly supports replay. If multiple independent passes are required, materialize once or recreate the iterator from a reusable source and make that memory tradeoff explicit.",
      correctedCode: "def collect_errors(events):\n    errors = [event for event in events if event.failed]\n    return len(errors), errors"
    },
    {
      id: "basics-bool-key",
      title: "Boolean and integer keys collide",
      context: "The counters must separately track the Boolean result True and the numeric status code 1.",
      code: "counts = {True: 0, 1: 0}\ncounts[True] += 1\ncounts[1] += 1",
      question: "Which review explains the surprising count?",
      hint: "Compare True == 1 and their hashes in Python.",
      answer: "True and 1 compare equal and share a hash, so this dictionary has one key rather than two. Use distinct typed labels or separate fields.",
      distractors: [
        wrong("Use collections.Counter because Counter preserves keys by insertion order and therefore keeps Boolean and integer entries separate.", "Counter follows the same dictionary key equality and hashing rules, so True and 1 still refer to the same counter entry."),
        wrong("Insert the integer key before the Boolean key so the dictionary retains the numeric bucket and creates a second Boolean bucket afterward.", "Insertion order affects which key object is displayed, not equality. The second assignment still updates the existing equal key."),
        wrong("Convert the count values to floats so increments for True and 1 cannot be merged through Python's integer arithmetic rules.", "The collision is between dictionary keys, not the numeric types of their values. Changing stored counter values cannot separate the buckets.")
      ],
      correctIndex: 2,
      explanation: "In Python, bool is a subclass of int: True equals 1 and has the same hash, so a dictionary treats them as one key.",
      principle: "Dictionary key separation depends on equality and hashing, not merely on how values are spelled or typed at the call site. When domain categories must remain distinct, encode them with unambiguous labels or dedicated fields.",
      correctedCode: "counts = {\"boolean_true\": 0, \"status_code_1\": 0}\ncounts[\"boolean_true\"] += 1\ncounts[\"status_code_1\"] += 1"
    },
    {
      id: "basics-or-condition",
      title: "The condition that is always true",
      context: "Only administrators and owners may delete the workspace.",
      code: "def can_delete(role):\n    if role == \"admin\" or \"owner\":\n        return True\n    return False",
      question: "Which comment protects authorization?",
      hint: "Evaluate the second operand of or without assuming another comparison.",
      answer: "The bare 'owner' string is always truthy, granting every role access. Compare both roles or use membership in an allowed-role set.",
      distractors: [
        wrong("Normalize role with lower before this condition because an uppercase ADMIN value currently bypasses the authorized branch.", "Case normalization may define accepted input, but the current branch is entered for every value, including completely unauthorized roles."),
        wrong("Change or to and so a role must equal admin while the owner string remains truthy, limiting deletion to administrators.", "That happens to restrict access to admin but silently removes owners from the stated policy and still relies on a bare truthy string."),
        wrong("Return the condition directly instead of using an if statement so Python preserves its Boolean result without an unnecessary branch.", "The expression returns the truthy string 'owner' for unauthorized roles. Returning it directly preserves rather than fixes the authorization defect.")
      ],
      correctIndex: 0,
      explanation: "or does not distribute the equality comparison. The non-empty literal 'owner' is always truthy, making the branch unconditional.",
      principle: "Every alternative in a Boolean condition must be a complete predicate unless membership expresses the intent more clearly. Bare non-empty strings and other truthy constants can turn security checks into unconditional success.",
      correctedCode: "def can_delete(role):\n    return role in {\"admin\", \"owner\"}"
    },
    {
      id: "basics-singleton-tuple",
      title: "Parentheses without a tuple",
      context: "The configuration should allow only the exact role name admin.",
      code: "ALLOWED_ROLES = (\"admin\")\n\ndef allowed(role):\n    return role in ALLOWED_ROLES",
      question: "What subtle behavior should the review call out?",
      hint: "A one-item tuple needs punctuation in addition to parentheses.",
      answer: "ALLOWED_ROLES is a string, so in performs substring matching. Add the trailing comma or use a set for exact role membership.",
      distractors: [
        wrong("Replace the tuple with a list because membership tests on tuples compare object identity while lists compare string values.", "Tuple and list membership both use equality for these strings. The defect is that the current expression creates no tuple at all."),
        wrong("Keep the current constant but compare role.lower() in ALLOWED_ROLES so mixed-case administrators are accepted consistently.", "Normalization does not change substring behavior; short inputs such as 'min' would still be accepted as part of the admin string."),
        wrong("Wrap ALLOWED_ROLES with tuple at the membership check so Python converts the configured role into one immutable allowed value.", "tuple('admin') produces individual character entries, not the single string 'admin', so exact role membership would still be wrong.")
      ],
      correctIndex: 3,
      explanation: "Parentheses group an expression; the comma creates a tuple. The current constant is the plain string 'admin'.",
      principle: "In Python, punctuation rather than parentheses defines a one-element tuple. Verify collection types at boundaries because membership against a string means substring matching, which is rarely a safe substitute for exact identifier membership.",
      correctedCode: "ALLOWED_ROLES = {\"admin\"}\n\ndef allowed(role):\n    return role in ALLOWED_ROLES"
    },
    {
      id: "basics-boolean-precedence",
      title: "An inactive owner still gets access",
      context: "A user must be active and must also be either an administrator or an owner.",
      code: "def can_manage(user):\n    return user.active and user.is_admin or user.is_owner",
      question: "Which review matches the policy?",
      hint: "Apply Python's and-before-or precedence, then test an inactive owner.",
      answer: "and binds before or, so any owner passes even when inactive. Group the role alternatives and require active for the combined result.",
      distractors: [
        wrong("Reverse the operands to check user.is_owner or user.is_admin and user.active so owners are evaluated before administrators.", "Reordering retains the precedence defect in a different form: owners still bypass the active-account requirement."),
        wrong("Convert each attribute with bool so database-backed truthy values cannot alter the order in which Python evaluates this expression.", "Boolean conversion may normalize types, but operator precedence still allows an inactive owner to satisfy the final or branch."),
        wrong("Use bitwise operators with explicit parentheses because ampersand and pipe evaluate every authorization attribute without short-circuiting.", "Eager evaluation is not required and bitwise operators can behave unexpectedly on non-Boolean values. Clear Boolean grouping directly expresses the policy.")
      ],
      correctIndex: 1,
      explanation: "The expression is evaluated as (active and is_admin) or is_owner. Ownership therefore bypasses the active check.",
      principle: "When an authorization rule combines required conditions with alternative roles, use parentheses that mirror the policy sentence. Never rely on a reviewer or caller to remember operator precedence at a security boundary.",
      correctedCode: "def can_manage(user):\n    return user.active and (user.is_admin or user.is_owner)"
    }
  ],
  2: [
    {
      id: "naming-count-as-user",
      title: "A count named like an object",
      context: "The value is passed to capacity checks and dashboard metrics.",
      code: "user = len(active_users)\nif user > plan.limit:\n    raise CapacityError()",
      question: "Which naming change prevents misuse?",
      hint: "Ask what type and unit a reader expects from the singular noun user.",
      answer: "user is an integer count, not a user object. Rename it active_user_count so both the population and quantity are explicit.",
      distractors: [
        wrong("Rename plan.limit to max because the comparison already shows that the value is an upper bound for the current account.", "max is less specific and leaves the misleading user variable unchanged; it also hides what resource the maximum limits."),
        wrong("Rename active_users to users because the len call already communicates that only the collection size matters below.", "Dropping active would erase an important filter state and still leave a number named as though it were one user object."),
        wrong("Use n for the length because short mathematical names are conventional whenever a value participates only in a numeric comparison.", "A domain review benefits from knowing which population is counted. n saves characters but makes capacity mistakes easier to miss.")
      ],
      correctIndex: 0,
      explanation: "The singular noun user suggests an object with user fields, while the runtime value is an integer count of active users.",
      principle: "Name quantities with both the population and the measurement, such as active_user_count or payload_size_bytes. A precise quantity name helps reviewers compare compatible values and prevents callers from treating a scalar like a domain object.",
      correctedCode: "active_user_count = len(active_users)\nif active_user_count > plan.active_user_limit:\n    raise CapacityError()"
    },
    {
      id: "naming-hidden-side-effect",
      title: "A getter that sends an email",
      context: "Callers use this function while rendering invoice previews.",
      code: "def get_invoice(order):\n    invoice = build_invoice(order)\n    email_invoice(invoice)\n    return invoice",
      question: "What contract problem should the review surface?",
      hint: "A caller reading get_invoice expects retrieval, not an external action.",
      answer: "get_invoice unexpectedly sends email, so a preview can notify customers twice. Separate the read/build path from the send command.",
      distractors: [
        wrong("Rename email_invoice to notify_customer because the current helper name exposes the transport rather than the business outcome.", "That rename may improve the lower-level command, but callers of get_invoice would still have no warning that any notification occurs."),
        wrong("Rename get_invoice to build_and_return_invoice; the email can remain because the new name makes construction explicit.", "The new name reveals construction but still hides the externally visible email side effect that preview callers must not trigger."),
        wrong("Rename invoice to generated_invoice so the local variable records that it was built during this call rather than fetched from storage.", "The local name becomes clearer, but the public function contract still disguises an email send behind a getter-style name.")
      ],
      correctIndex: 2,
      explanation: "A getter-like name suggests a read-only operation. The hidden email action can create duplicates or customer impact when called from previews.",
      principle: "Function names should reveal externally visible side effects such as sending, charging, persisting, or deleting. Separate query functions from commands when possible so harmless-looking reads cannot unexpectedly change the world.",
      correctedCode: "def create_invoice(order):\n    return build_invoice(order)\n\ndef send_invoice(invoice):\n    email_invoice(invoice)"
    },
    {
      id: "naming-singular-collection",
      title: "A collection with a singular name",
      context: "The query can return many overdue orders for one account.",
      code: "order = repository.find_overdue(account_id)\nfor item in order:\n    notify(item)",
      question: "Which review most improves comprehension?",
      hint: "The variable's grammatical number should match its cardinality.",
      answer: "order contains many results, hiding cardinality at call sites. Rename it overdue_orders and use order for each loop element.",
      distractors: [
        wrong("Rename item to overdue_order_item so the loop variable contains both the query state and its position in the returned collection.", "The element is an order rather than an order item, and the outer collection would remain misleadingly singular."),
        wrong("Rename repository to order_repository because every repository variable should include the entity type it loads.", "That may add context in a larger module, but it does not repair the direct mismatch between a many-valued result and its singular name."),
        wrong("Rename find_overdue to list_overdue_order so the method name is explicit even if the result variable remains singular.", "A collection-returning method should indeed signal multiplicity, but retaining order for the collection still encourages incorrect use at the call site.")
      ],
      correctIndex: 1,
      explanation: "The variable holds multiple orders but is named as one order, forcing readers to infer cardinality only from the loop.",
      principle: "Use plural names for collections and singular names for individual elements, even when the collection currently has one item. Cardinality is part of the contract and should be visible before a reader inspects control flow.",
      correctedCode: "overdue_orders = repository.find_overdue(account_id)\nfor order in overdue_orders:\n    notify(order)"
    },
    {
      id: "naming-ambiguous-date",
      title: "A date without a clock contract",
      context: "The service receives UTC timestamps but also renders values in each tenant's local timezone.",
      code: "def expired(expires):\n    return expires < datetime.now()",
      question: "What should the names make explicit?",
      hint: "A timestamp boundary needs both meaning and timezone awareness.",
      answer: "The names hide timezone assumptions. Use aware datetimes named expires_at_utc and now_utc so incompatible clock values are obvious.",
      distractors: [
        wrong("Rename expired to is_old because the function compares temporal ordering rather than validating an explicit expiration status field.", "is_old is vaguer than expired and still fails to expose whether the timestamps use UTC, tenant time, or naive local time."),
        wrong("Rename expires to expiry_date because date is the standard suffix for every value that participates in a datetime comparison.", "The value appears to include a time of day, and date would misleadingly suggest day-level precision while leaving timezone unclear."),
        wrong("Rename datetime.now to current_time so tests can replace that expression with a fixed value through monkeypatching.", "A local alias does not define the timezone contract, and monkeypatching the module call does not make naive and aware values compatible.")
      ],
      correctIndex: 3,
      explanation: "The names omit whether the values are UTC, tenant-local, naive, or timezone-aware, making a critical boundary easy to compare incorrectly.",
      principle: "For timestamps crossing system or tenant boundaries, encode timezone or clock assumptions in names and types. Names such as created_at_utc make incompatible comparisons visible during review before they become time-dependent production defects.",
      correctedCode: "from datetime import datetime, timezone\n\ndef expired(expires_at_utc):\n    now_utc = datetime.now(timezone.utc)\n    return expires_at_utc < now_utc"
    },
    {
      id: "naming-partial-validity",
      title: "Valid means less than callers assume",
      context: "This check runs before an authenticated user publishes a document.",
      code: "def is_valid(document):\n    return bool(document.title and document.body)",
      question: "Which naming issue creates authorization risk?",
      hint: "List the different kinds of validity a publishing caller might infer.",
      answer: "is_valid proves content presence, not authorization or policy approval. Rename it has_required_content and keep publish checks separate.",
      distractors: [
        wrong("Rename document to draft because unpublished content should never be described with the final domain entity name before approval.", "The object may still correctly be a document. The dangerous ambiguity is the broad result name that overstates what was checked."),
        wrong("Rename body to content because a document body could otherwise be confused with an HTTP request body in service code.", "That local domain improvement does not prevent callers from treating a limited content check as complete publish validation."),
        wrong("Rename is_valid to can_publish because the function is specifically called before the publish operation and should describe that outcome.", "can_publish would strengthen the false promise: the helper does not check user authorization or other publication policy." )
      ],
      correctIndex: 2,
      explanation: "The broad name is_valid implies a complete decision, while the implementation checks only the presence of two content fields.",
      principle: "Name predicates after the exact evidence they establish rather than the larger decision a caller hopes to make. Broad names such as valid or safe invite reuse in contexts whose permissions, policy, or state were never checked.",
      correctedCode: "def has_required_content(document):\n    return bool(document.title and document.body)"
    },
    {
      id: "naming-mutation-contract",
      title: "Normalization mutates its input",
      context: "Several callers reuse the original tags after requesting a normalized copy.",
      code: "def normalize_tags(tags):\n    tags.sort()\n    return tags",
      question: "What should the review request?",
      hint: "The name does not tell callers that their list order will change.",
      answer: "The name hides mutation of caller-owned data. Return sorted(tags), or explicitly name and document an in-place operation.",
      distractors: [
        wrong("Rename tags to mutable_tags so the parameter advertises caller-owned mutation while retaining the in-place sort for efficiency.", "A parameter name inside the implementation is not visible at every call site and does not provide a clear function-level mutation contract."),
        wrong("Rename sort to stable_sort because preserving equal-item order is the important behavioral property of normalization.", "Python's sort is already stable, and an invented method name would not reveal that the caller's list is modified in place."),
        wrong("Rename the function sorted_tags but retain the in-place sort because the returned value is guaranteed to be ordered.", "sorted_tags describes the result while still concealing mutation of the input, which is the surprising behavior callers need to know.")
      ],
      correctIndex: 0,
      explanation: "The transformation-style name does not warn callers that the input list itself is reordered.",
      principle: "A function that mutates caller-owned data should state that contract through an in-place name or a clearly established command convention. Otherwise prefer returning a new value so transformation-style names remain safe to compose.",
      correctedCode: "def normalize_tags(tags):\n    return sorted(tags)"
    },
    {
      id: "naming-generic-abbreviations",
      title: "The review requires decoding every variable",
      context: "order.total_dollars is an exact Decimal amount with at most two fractional digits; the provider accepts integer cents.",
      code: "def charge(o):\n    v = o.total * 100\n    p = gateway.charge(v)\n    return p",
      question: "Which rename provides the most safety?",
      hint: "Names at a money boundary should expose both domain meaning and units.",
      answer: "v hides both meaning and units. Rename it amount_cents, convert deliberately to int, and name the provider result payment.",
      distractors: [
        wrong("Rename o to obj because the current single letter does not reveal that the parameter is a Python object passed from another layer.", "obj remains generic and discards the useful order domain. It does nothing to expose the high-risk monetary unit conversion."),
        wrong("Rename p to response because every gateway call returns a response object whose fields must be checked by the caller.", "response is somewhat clearer, but payment is more domain-specific and the amount variable still conceals the cents contract."),
        wrong("Rename v to total because it is calculated directly from the order total and therefore represents the same business value.", "total still hides the unit change. At a payment boundary, confusing dollars with cents can produce a hundred-fold charging error." )
      ],
      correctIndex: 3,
      explanation: "Generic abbreviations conceal both the monetary unit and the meaning of the provider result at a high-risk boundary.",
      principle: "At financial, timing, storage, and protocol boundaries, names should carry domain meaning and units rather than rely on nearby arithmetic. Explicit names let reviewers detect incompatible values without reconstructing every assignment.",
      correctedCode: "def charge(order):\n    amount_cents = int(order.total_dollars * 100)\n    payment = gateway.charge(amount_cents)\n    return payment"
    },
    {
      id: "naming-id-kind",
      title: "An identifier without its entity",
      context: "The handler works with tenant IDs, account IDs, and user IDs that are all UUID strings.",
      code: "def suspend(id, account_id):\n    audit.log(id, account_id)\n    repository.suspend(account_id, id)",
      question: "What naming correction prevents argument swaps?",
      hint: "Two values share a representation but identify different entities.",
      answer: "The bare id can be swapped with account_id. Rename it user_id and use consistent keyword arguments at each call.",
      distractors: [
        wrong("Rename account_id to parent_id because the account owns the user and therefore acts as the parent in repository lookups.", "parent_id replaces a precise domain entity with a structural relationship and leaves the completely ambiguous id parameter unchanged."),
        wrong("Rename both parameters to first_id and second_id so their call order is visible wherever the function is invoked.", "Position labels do not carry domain meaning and make swaps more likely when another function expects the opposite positional order."),
        wrong("Keep id but annotate both parameters as str so static analysis rejects callers that pass a non-identifier value.", "Both identifiers are strings, so type annotations cannot distinguish them; the ambiguous name and inconsistent order remain.")
      ],
      correctIndex: 1,
      explanation: "The bare name id omits its entity type, even though several interchangeable UUID-shaped identifiers are in scope.",
      principle: "When several identifiers share the same runtime type, include the entity in each name and keep their ordering consistent. Names such as tenant_id and user_id provide lightweight type safety at call sites that plain strings cannot.",
      correctedCode: "def suspend(user_id, account_id):\n    audit.log(user_id=user_id, account_id=account_id)\n    repository.suspend(user_id=user_id, account_id=account_id)"
    }
  ],
  3: [
    {
      id: "loops-inclusive-end",
      title: "The final day is never processed",
      context: "Both start_day and end_day are inclusive dates in the reporting contract.",
      code: "def run_reports(start_day, end_day):\n    for offset in range((end_day - start_day).days):\n        run_report(start_day + timedelta(days=offset))",
      question: "Which review matches the boundary contract?",
      hint: "Try a range where start_day and end_day are the same date.",
      answer: "The exclusive stop skips end_day and an equal-date range. Iterate through days + 1 to include both contract boundaries.",
      distractors: [
        wrong("Start range at 1 so the loop avoids processing start_day twice when consecutive report windows share a boundary date.", "The stated contract includes start_day for each call. Starting at one would skip the first date and still not include the end date."),
        wrong("Replace the range with while current_day < end_day so the boundary rule is visible without converting dates to integers.", "A strict less-than loop still excludes the inclusive end date. The control structure changes, but the off-by-one contract does not."),
        wrong("Reject equal start and end dates because a report interval needs at least one full day between its two boundaries.", "The contract explicitly allows an inclusive one-day interval, which should run exactly one report rather than being rejected." )
      ],
      correctIndex: 0,
      explanation: "range excludes its stop value. Using only the date difference processes offsets 0 through days - 1 and never reaches end_day.",
      principle: "Translate inclusive and exclusive boundary words into concrete smallest examples before reviewing a loop. Zero-length and one-element ranges expose whether the stop value, first element, and final element follow the promised contract.",
      correctedCode: "def run_reports(start_day, end_day):\n    days = (end_day - start_day).days\n    for offset in range(days + 1):\n        run_report(start_day + timedelta(days=offset))"
    },
    {
      id: "loops-zip-truncation",
      title: "zip silently drops recipients",
      context: "Every recipient must receive a message, and missing templates should be treated as configuration errors.",
      code: "def send_all(recipients, templates):\n    for recipient, template in zip(recipients, templates):\n        send(recipient, template)",
      question: "What data-loss risk should the review identify?",
      hint: "Ask what zip does when its inputs have different lengths.",
      answer: "zip stops at the shorter input and can leave recipients unsent. Validate equal lengths or use zip(strict=True) on this pairing.",
      distractors: [
        wrong("Convert both inputs to sets before zipping so duplicate recipients and duplicate templates cannot create repeated sends.", "Sets discard ordering and do not align related elements; they also do nothing to detect that one input has more items than the other."),
        wrong("Use enumerate around zip and log the final index so operations can later determine how many recipient-template pairs were processed.", "A count can reveal a mismatch only if it is compared with both expected lengths; logging alone still permits silent skipped recipients."),
        wrong("Reverse the zip arguments so templates drive iteration and every configured message body is consumed exactly once.", "zip truncates regardless of argument order. Reversing operands merely changes tuple positions and can still omit recipients." )
      ],
      correctIndex: 2,
      explanation: "The default zip behavior ends when either iterable ends, silently ignoring remaining elements from the longer input.",
      principle: "When two sequences represent a required one-to-one relationship, make cardinality validation part of the loop contract. Silent truncation is convenient for optional pairing but dangerous when every item must be processed.",
      correctedCode: "def send_all(recipients, templates):\n    for recipient, template in zip(recipients, templates, strict=True):\n        send(recipient, template)"
    },
    {
      id: "loops-retry-count",
      title: "Three retries became three attempts",
      context: "The setting max_retries=3 means one initial attempt followed by as many as three retries.",
      code: "def fetch(max_retries=3):\n    for attempt in range(max_retries):\n        try:\n            return remote.fetch()\n        except TransientError:\n            pass\n    raise Unavailable()",
      question: "Which boundary bug changes the resilience policy?",
      hint: "Separate the initial attempt from the number of retries allowed after it.",
      answer: "max_retries=3 permits four calls: one attempt plus three retries. Loop max_retries + 1 times and preserve the final failure as cause.",
      distractors: [
        wrong("Start the range at 1 so attempt numbers correspond to human-readable retry counts and the first failure is recorded as retry one.", "Changing labels does not add the missing fourth total attempt; range(1, 3) would actually reduce the number of executions."),
        wrong("Rename max_retries to max_attempts and keep the loop because changing the setting contract is safer than adding another provider request.", "That is a possible product decision, but it silently contradicts the explicitly stated retries contract instead of implementing it."),
        wrong("Move raise Unavailable inside the except block when attempt equals zero so persistent provider failures fail faster.", "Raising after the first failure disables all configured retries, eliminating the resilience behavior rather than fixing its count." )
      ],
      correctIndex: 1,
      explanation: "Retries count work after the initial attempt. A maximum of three retries therefore permits up to four total calls.",
      principle: "Keep attempts and retries as separate quantities in names, metrics, and loop bounds. Write out the sequence for zero and one retry so the initial operation and every permitted repeat are counted exactly once.",
      correctedCode: "def fetch(max_retries=3):\n    for attempt in range(max_retries + 1):\n        try:\n            return remote.fetch()\n        except TransientError as error:\n            if attempt == max_retries:\n                raise Unavailable() from error"
    },
    {
      id: "loops-early-return",
      title: "Only the first invoice is checked",
      context: "The account is delinquent when any invoice in the collection is overdue.",
      code: "def has_overdue(invoices):\n    for invoice in invoices:\n        return invoice.is_overdue\n    return False",
      question: "What should block this loop?",
      hint: "Trace a collection whose first invoice is current and second invoice is overdue.",
      answer: "The loop returns after the first invoice. Return True only when an overdue invoice is found, and return False after the full scan.",
      distractors: [
        wrong("Sort invoices by due date before the loop so the invoice most likely to be overdue is always checked first.", "Sorting changes performance and may often mask the defect, but the function would still inspect only one invoice rather than guarantee any-match behavior."),
        wrong("Replace return with yield so callers can iterate over every invoice's overdue status and decide whether the account is delinquent.", "That changes the function from a Boolean predicate into a generator and shifts its promised decision to every caller."),
        wrong("Move return False into an else block on the for statement so empty collections and fully processed collections are handled separately.", "A loop else does not help while the first iteration always returns. The function must continue past non-overdue invoices." )
      ],
      correctIndex: 3,
      explanation: "Any return in the first loop iteration exits the function, so later invoices are never inspected.",
      principle: "In loops implementing any or all semantics, place successful early exits only on the condition that proves the result. The fallback result belongs after the loop, where reaching it proves that every relevant element was examined.",
      correctedCode: "def has_overdue(invoices):\n    for invoice in invoices:\n        if invoice.is_overdue:\n            return True\n    return False"
    },
    {
      id: "loops-dict-mutation",
      title: "Deleting while iterating keys",
      context: "Expired cache entries should be removed without interrupting cleanup.",
      code: "def remove_expired(cache, now):\n    for key in cache:\n        if cache[key].expires_at <= now:\n            del cache[key]",
      question: "Which review catches the runtime failure?",
      hint: "The dictionary's size changes while its live iterator is active.",
      answer: "Deleting changes dictionary size during live iteration and raises RuntimeError. Traverse a key snapshot or build a filtered mapping.",
      distractors: [
        wrong("Iterate over cache.values instead because removing by key is safe when the loop itself exposes only value objects.", "A values view is also live, and changing dictionary size during its iteration still raises a runtime error; the key is also needed for deletion."),
        wrong("Catch RuntimeError around del and continue so entries removed before the size change remain cleaned up even if later keys are skipped.", "The iterator becomes invalid after mutation. Swallowing the error produces partial, unpredictable cleanup and can leave expired entries behind."),
        wrong("Use pop(key, None) instead of del so deletion becomes tolerant when another cleanup path removed the same entry first.", "pop can handle a missing key, but it still changes dictionary size while the live iterator is running and triggers the same iteration error." )
      ],
      correctIndex: 2,
      explanation: "Dictionary iteration uses a live view. Removing an entry invalidates the iterator because the mapping size changes.",
      principle: "Do not structurally mutate a collection while traversing its live iterator unless that collection explicitly supports it. Iterate over a stable snapshot or produce a new collection so traversal and mutation have separate ownership.",
      correctedCode: "def remove_expired(cache, now):\n    for key in list(cache):\n        if cache[key].expires_at <= now:\n            del cache[key]"
    },
    {
      id: "loops-chunk-step",
      title: "A chunk size that can stop the job",
      context: "Operators configure chunk_size, and invalid values should fail before processing begins.",
      code: "def chunks(items, chunk_size):\n    for start in range(0, len(items), chunk_size):\n        yield items[start:start + chunk_size]",
      question: "What boundary validation is missing?",
      hint: "Test the configuration values zero and negative one.",
      answer: "Validate chunk_size > 0; zero is invalid and a negative step cannot traverse increasing bounds.",
      distractors: [
        wrong("Clamp chunk_size to len(items) so oversized, zero, and negative settings always produce one complete batch.", "Clamping invalid values silently hides operator mistakes, and an empty input still makes zero an invalid range step."),
        wrong("Use abs(chunk_size) as the range step so negative operator values preserve their intended magnitude while moving forward.", "Converting invalid input creates surprising behavior and zero remains invalid; the contract should reject nonsensical configuration explicitly."),
        wrong("Return an empty iterator whenever not chunk_size so zero behaves consistently with an empty items collection.", "Zero means invalid configuration, not an empty workload. Treating it as success can silently skip every item in a production job." )
      ],
      correctIndex: 0,
      explanation: "range requires a non-zero step, and a negative step with increasing bounds executes no iterations. Both violate the positive chunk-size contract.",
      principle: "Validate loop-control configuration before constructing the iterator, especially step, batch, and page sizes. Invalid control values should fail with domain context rather than surface as low-level errors or silent empty work.",
      correctedCode: "def chunks(items, chunk_size):\n    if chunk_size <= 0:\n        raise ValueError(\"chunk_size must be positive\")\n    for start in range(0, len(items), chunk_size):\n        yield items[start:start + chunk_size]"
    },
    {
      id: "loops-enumerate-offset",
      title: "A displayed row number used as an index",
      context: "Error messages use one-based row numbers, but rows remains a zero-based Python list.",
      code: "for row_number, row in enumerate(rows, start=1):\n    if invalid(row):\n        rejected.append(rows[row_number])",
      question: "Which review identifies the indexing defect?",
      hint: "The display number and list index use different coordinate systems.",
      answer: "row_number is one-based but list indexes are zero-based, so this selects the next row or raises. Append the row already in hand.",
      distractors: [
        wrong("Remove start=1 so error messages report native list indexes and rejected rows always align with the same number.", "That could align indexes but degrades the stated one-based reporting contract; using the current row avoids coupling display numbering to access."),
        wrong("Subtract one only when row_number equals len(rows) so the final invalid row does not raise IndexError.", "Every one-based number is offset from the corresponding zero-based index, not only the final element; earlier rows are also misclassified."),
        wrong("Convert rows to a dictionary keyed by one-based numbers before the loop so display labels and lookup keys share the same coordinate system.", "A new mapping adds unnecessary memory and complexity when the loop already provides the exact row object that should be appended." )
      ],
      correctIndex: 3,
      explanation: "enumerate(start=1) changes the reported counter but not list indexing. rows[row_number] refers to the following item.",
      principle: "Keep human-facing sequence numbers separate from zero-based storage indexes unless the conversion is explicit. Prefer using the element already supplied by the loop so presentation coordinates cannot corrupt data access.",
      correctedCode: "for row_number, row in enumerate(rows, start=1):\n    if invalid(row):\n        rejected.append(row)"
    },
    {
      id: "loops-pagination-token",
      title: "A repeated pagination token",
      context: "page.token echoes the request cursor, page.next_token is the continuation cursor, and an empty page can occur before next_token becomes None.",
      code: "def all_events():\n    token = None\n    while True:\n        page = api.list_events(token=token)\n        if not page.items:\n            break\n        yield from page.items\n        token = page.token",
      question: "What pagination assumption is unsafe?",
      hint: "Distinguish the token used for this request from the token for the next request.",
      answer: "The loop reuses page.token and treats empty pages as final. Use next_token, stop on None, and reject a cursor that does not advance.",
      distractors: [
        wrong("Initialize token to an empty string because providers generally reserve None for an invalid missing parameter rather than the first page.", "The provider contract must define the initial cursor; changing it speculatively does not repair use of the wrong response field."),
        wrong("Move the token assignment before yield from so generator suspension cannot cause the same page to be requested after iteration resumes.", "Local assignment persists across generator suspension. Ordering around yield does not help if the assigned field is the current token rather than next_token."),
        wrong("Break whenever len(page.items) is smaller than the provider page size so a partial page becomes the authoritative completion signal.", "Providers can return partial pages while still supplying a continuation token. The cursor, not item count, defines whether more data exists." )
      ],
      correctIndex: 1,
      explanation: "Pagination must advance using the provider's continuation field. Item emptiness is not always equivalent to completion.",
      principle: "Model pagination as a state transition from the request cursor to the documented next cursor. Stop only on the provider's explicit terminal signal, and test repeated, empty, partial, and final pages for forward progress.",
      correctedCode: "def all_events():\n    token = None\n    while True:\n        page = api.list_events(token=token)\n        yield from page.items\n        next_token = page.next_token\n        if next_token is None:\n            break\n        if next_token == token:\n            raise PaginationError(\"cursor did not advance\")\n        token = next_token"
    }
  ],
  4: [
    {
      id: "functions-late-binding",
      title: "Every callback uses the final value",
      context: "One callback is registered for each queue name and must consume from that specific queue.",
      code: "def handlers(queue_names):\n    return [lambda: consume(name) for name in queue_names]",
      question: "Which review catches the closure behavior?",
      hint: "Ask when the lambda looks up name: creation time or call time.",
      answer: "Every lambda reads the loop variable later and gets the final name. Bind each value when creating its callback.",
      distractors: [
        wrong("Replace the list comprehension with a for loop because comprehensions create a separate scope that prevents callbacks from retaining values.", "A for loop still creates closures over a variable whose final value is observed later; changing syntax does not bind each iteration value."),
        wrong("Copy queue_names before the comprehension so later mutations to the caller's list cannot change which queue each lambda consumes.", "The issue is the shared loop variable inside the closure, not later mutation of the input list holding the original names."),
        wrong("Call consume immediately inside the comprehension and store its return value so each queue name is resolved before the loop advances.", "That removes deferred callbacks entirely and performs consumption during registration, changing the required execution model." )
      ],
      correctIndex: 0,
      explanation: "Python closures capture variables, not a frozen value per iteration. Each lambda reads name after the loop has finished.",
      principle: "When creating callbacks in a loop, verify whether the closure binds a variable or the current value. Bind immutable iteration values explicitly so deferred execution cannot observe the loop's final state.",
      correctedCode: "def handlers(queue_names):\n    return [lambda name=name: consume(name) for name in queue_names]"
    },
    {
      id: "functions-global-tenant",
      title: "Tenant state stored globally",
      context: "The web process serves concurrent requests for many tenants.",
      code: "current_tenant = None\n\ndef begin_request(tenant_id):\n    global current_tenant\n    current_tenant = tenant_id\n\ndef load_user(user_id):\n    return db.get(current_tenant, user_id)",
      question: "What should block this state design?",
      hint: "Two requests can interleave between begin_request and load_user.",
      answer: "Another request can overwrite the global tenant. Pass tenant_id explicitly or use request-local context.",
      distractors: [
        wrong("Protect assignments to current_tenant with a thread lock so only one request changes the variable at any exact moment.", "A lock around assignment does not preserve the value for the remainder of a request; another request can overwrite it before load_user."),
        wrong("Reset current_tenant to None after every database call so a stale tenant value cannot affect the next request on the worker.", "Resetting afterward does not prevent concurrent interleaving before the call and makes multi-call requests lose their tenant context."),
        wrong("Move current_tenant into the database module so tenant routing state lives beside the function that consumes it.", "Relocating the same mutable process-global value does not isolate requests or prevent cross-tenant overwrites." )
      ],
      correctIndex: 2,
      explanation: "Concurrent requests share module globals, allowing one request's tenant identifier to be used by another request's query.",
      principle: "Request identity, tenant identity, and authorization state must have request-local ownership or be passed explicitly. Process globals are shared across users and should never carry security context between asynchronous or threaded operations.",
      correctedCode: "def load_user(tenant_id, user_id):\n    return db.get(tenant_id=tenant_id, user_id=user_id)"
    },
    {
      id: "functions-cached-mutable",
      title: "A cached list returned to callers",
      context: "The cached permissions are shared for performance, but callers may filter their local result.",
      code: "@lru_cache\ndef permissions(role):\n    return load_permissions(role)\n\nallowed = permissions(\"editor\")\nallowed.remove(\"delete\")",
      question: "Which state leak should the review identify?",
      hint: "lru_cache returns the same stored object for the same arguments.",
      answer: "Callers mutate the same cached list. Cache an immutable value or return a defensive copy.",
      distractors: [
        wrong("Increase the cache size so each caller is more likely to receive a separate list entry before the editor key is reused.", "Cache entries are keyed by arguments, not callers. Every call with editor still receives the same object regardless of cache capacity."),
        wrong("Clear the entire cache after allowed.remove so later calls reload the original permissions from persistent storage.", "That relies on every caller remembering hidden cache ownership, discards useful entries, and leaves concurrent readers exposed before clearing."),
        wrong("Move remove into the permissions function so the cached value is filtered consistently before any caller can observe delete.", "That changes the permission contract for all editors and still caches a mutable list that other callers can modify in different ways." )
      ],
      correctIndex: 1,
      explanation: "Caching preserves the returned object itself. Mutating that list changes the value held inside the cache.",
      principle: "Cached return values are shared state even when the function looks pure. Prefer immutable cached objects, and give callers fresh mutable copies when they need local modification.",
      correctedCode: "@lru_cache\ndef permissions(role):\n    return tuple(load_permissions(role))\n\nallowed = list(permissions(\"editor\"))\nallowed.remove(\"delete\")"
    },
    {
      id: "functions-captured-config",
      title: "The default captured old configuration",
      context: "Tests and runtime configuration can change DEFAULT_REGION after the module is imported.",
      code: "DEFAULT_REGION = load_region()\n\ndef route(order, region=DEFAULT_REGION):\n    return send(order, region)",
      question: "What timing behavior is hidden in the signature?",
      hint: "Default argument expressions run when the function is defined.",
      answer: "The default captures DEFAULT_REGION once, so later changes are ignored. Resolve the current value inside each route call.",
      distractors: [
        wrong("Declare DEFAULT_REGION global inside route so Python refreshes the default expression whenever the module variable changes.", "global affects assignment scope inside a function; it does not cause an already evaluated default argument to be recalculated."),
        wrong("Reload the module after configuration changes so Python defines route again with a new default region value.", "Module reload is a fragile operational workaround that can duplicate state and does not provide a clear per-call configuration contract."),
        wrong("Move load_region into the call to send so the region is always current even when a caller explicitly supplies an override.", "That would ignore explicit region arguments. Only the omitted case should resolve the current configured default." )
      ],
      correctIndex: 3,
      explanation: "Default argument values are evaluated once during function definition, not each time the function is called.",
      principle: "Use immutable constants as direct defaults only when capturing the definition-time value is intentional. For dynamic configuration, clocks, or mutable objects, use a sentinel and resolve the dependency inside the call.",
      correctedCode: "def route(order, region=None):\n    if region is None:\n        region = load_region()\n    return send(order, region)"
    },
    {
      id: "functions-property-side-effect",
      title: "Reading a property writes to storage",
      context: "Templates and logs read account.balance repeatedly while rendering a page.",
      code: "class Account:\n    @property\n    def balance(self):\n        self.refresh_from_bank()\n        repository.save(self)\n        return self._balance",
      question: "Which API design issue matters most?",
      hint: "Property access usually looks cheap and observational to a caller.",
      answer: "The property hides remote I/O and a write. Keep it local and expose refresh as an explicit command.",
      distractors: [
        wrong("Memoize balance with cached_property so the bank and repository are contacted only once for each Account instance.", "Caching reduces repetition but still hides the first external read and write behind attribute access and introduces unstated staleness."),
        wrong("Rename _balance to cached_balance so readers know the field may not match the bank until the property refresh completes.", "The private field name is not the public contract. Calling account.balance would still unexpectedly perform network and storage effects."),
        wrong("Move repository.save before refresh_from_bank so the previous balance is durably recorded before a provider failure occurs.", "That adds an incorrect stale write and does not address the surprising side effects or failure modes of reading a property." )
      ],
      correctIndex: 2,
      explanation: "A property read appears like ordinary attribute access but performs a bank request and a database write every time.",
      principle: "Keep property access cheap, predictable, and free of externally visible side effects unless the domain convention makes otherwise unmistakable. Network calls and persistence should use command-like methods that callers can schedule, retry, and observe explicitly.",
      correctedCode: "class Account:\n    @property\n    def balance(self):\n        return self._balance\n\n    def refresh_balance(self):\n        self.refresh_from_bank()\n        repository.save(self)"
    },
    {
      id: "functions-generator-reuse",
      title: "A validation pass empties the input",
      context: "events may be a generator from a streaming parser; the request contract caps a batch at 10,000 events, all of which must be validated before storage.",
      code: "def save_events(events):\n    if any(event.invalid for event in events):\n        raise ValueError(\"invalid event\")\n    repository.save_all(events)",
      question: "What state transition should the review call out?",
      hint: "any may stop early, but it still advances a one-pass input.",
      answer: "Validation consumes the generator, so storage sees only a suffix. Materialize the bounded batch once, then validate and store it.",
      distractors: [
        wrong("Replace any with all so validation traverses the entire generator before save_all and therefore leaves it positioned consistently.", "Traversing the entire generator leaves it fully exhausted; consistency does not make the events available for the subsequent save."),
        wrong("Call iter(events) separately for validation and persistence so each consumer receives its own iterator object over the same source.", "For generator inputs, iter returns the same object and current position. It does not duplicate or rewind the stream."),
        wrong("Move repository.save_all before validation and delete stored events if a later invalid item is discovered.", "That creates partial external side effects and a compensating-delete problem when the contract requires validation before persistence." )
      ],
      correctIndex: 0,
      explanation: "A generator is stateful. The any expression advances it, so the repository does not receive the original complete sequence.",
      principle: "A function accepting an iterable should decide whether it promises one-pass streaming or reusable collection semantics. Never traverse an unknown iterable twice without materializing it or explicitly requiring a replayable input type.",
      correctedCode: "def save_events(events):\n    checked = list(events)\n    if any(event.invalid for event in checked):\n        raise ValueError(\"invalid event\")\n    repository.save_all(checked)"
    },
    {
      id: "functions-internal-list",
      title: "The caller can rewrite internal state",
      context: "Registry plugins may be listed publicly, but registration is controlled by Registry methods.",
      code: "class Registry:\n    def __init__(self):\n        self._plugins = []\n\n    def plugins(self):\n        return self._plugins",
      question: "Which ownership problem should be raised?",
      hint: "A caller can append to the returned list without calling a Registry command.",
      answer: "plugins exposes the registry's mutable list, letting callers bypass validation. Return an immutable snapshot or defensive copy.",
      distractors: [
        wrong("Rename _plugins to plugins because returning the field publicly means the leading underscore no longer provides useful encapsulation.", "Removing the convention documents exposure but does not preserve the controlled-registration contract or prevent invalid mutation."),
        wrong("Add a lock around the return statement so concurrent callers cannot obtain the internal list at the same instant.", "Once a caller has the reference, it can mutate the list after the lock is released. Synchronizing retrieval does not restore ownership."),
        wrong("Move the list to a class attribute so every Registry instance shares one authoritative plugin collection.", "That increases unintended shared state across registries and still lets every caller mutate the collection directly." )
      ],
      correctIndex: 3,
      explanation: "Returning the internal list exposes the exact mutable object, allowing external code to append, remove, or reorder registry state.",
      principle: "Encapsulation requires controlling references to mutable state, not merely prefixing an attribute with an underscore. Return immutable values or copies when callers need observation without mutation authority.",
      correctedCode: "class Registry:\n    def __init__(self):\n        self._plugins = []\n\n    def plugins(self):\n        return tuple(self._plugins)"
    },
    {
      id: "functions-unclosed-resource",
      title: "A file handle depends on garbage collection",
      context: "This helper runs thousands of times in a long-lived worker and must release descriptors promptly.",
      code: "def first_line(path):\n    handle = open(path)\n    return handle.readline()",
      question: "What resource-state issue should the review identify?",
      hint: "The function returns without explicitly closing the opened handle.",
      answer: "The handle is not deterministically closed, so repeated calls can exhaust descriptors. Use with for cleanup on every path.",
      distractors: [
        wrong("Store handle in a module-level cache so later calls for the same path reuse one descriptor instead of repeatedly opening files.", "Cached handles can become stale, retain descriptors indefinitely, and require their own lifecycle; they do not establish safe ownership."),
        wrong("Call handle.close after the return statement so the cleanup remains visually adjacent to the read without changing the result path.", "Code after return is unreachable, so the descriptor would remain open exactly as it does now."),
        wrong("Open the file with buffering=0 so each read reaches the operating system and no buffered state needs an explicit close.", "Unbuffered mode does not release the descriptor. The underlying OS resource still needs deterministic cleanup." )
      ],
      correctIndex: 1,
      explanation: "The function opens a file but provides no guaranteed close path, relying on implementation-dependent object cleanup timing.",
      principle: "Acquire resources inside a context manager whenever their lifetime is scoped to an operation. Deterministic cleanup protects both normal and exceptional paths and makes ownership visible to reviewers.",
      correctedCode: "def first_line(path):\n    with open(path) as handle:\n        return handle.readline()"
    }
  ],
  5: [
    {
      id: "errors-bare-except",
      title: "The shutdown signal is swallowed",
      context: "The worker should skip malformed messages but must still stop promptly when the process receives an interrupt.",
      code: "def handle(message):\n    try:\n        process(message)\n    except:\n        logger.warning(\"message skipped\")",
      question: "Which review protects worker control flow?",
      hint: "A bare except catches exceptions outside ordinary application failures.",
      answer: "A bare except can swallow shutdown signals. Catch only the expected malformed-message error and log its context.",
      distractors: [
        wrong("Change logger.warning to logger.exception so every skipped message includes a traceback regardless of which failure occurred.", "A traceback improves observability but the handler would still swallow shutdown signals and unrelated defects that should terminate or alert."),
        wrong("Add a finally block that acknowledges the message so the queue cannot redeliver work after any kind of exception.", "Acknowledging unknown failures can lose unprocessed work, and finally would also acknowledge messages during shutdown or programming defects."),
        wrong("Catch Exception instead of using a bare except because every Exception subtype represents a safe message-level processing failure.", "Exception avoids BaseException shutdown signals but remains too broad: programming defects and infrastructure failures should not automatically become skipped messages." )
      ],
      correctIndex: 0,
      explanation: "A bare except catches BaseException subclasses such as KeyboardInterrupt and SystemExit, not just expected message-validation failures.",
      principle: "Catch exceptions at the narrowest boundary that can make a correct recovery decision. Control-flow signals and unknown defects should propagate rather than be converted into routine business outcomes.",
      correctedCode: "def handle(message):\n    try:\n        process(message)\n    except MalformedMessageError as error:\n        logger.warning(\"message skipped\", extra={\"message_id\": message.id, \"reason\": str(error)})"
    },
    {
      id: "errors-raise-traceback",
      title: "A traceback restarted at the handler",
      context: "Operations need the original failing line when repository errors reach the request boundary.",
      code: "try:\n    repository.save(order)\nexcept DatabaseError as error:\n    logger.exception(\"save failed\")\n    raise error",
      question: "What should the review change about re-raising?",
      hint: "Inside an except block, raise and raise error do not preserve traceback history identically.",
      answer: "raise error adds the handler frame to the existing traceback. Use bare raise to re-raise without adding that extra frame.",
      distractors: [
        wrong("Remove the raise because logger.exception already records the failure and duplicate propagation creates noisy request-level logs.", "Logging does not make the failed save successful. Swallowing the error can let callers continue as though the order was persisted."),
        wrong("Wrap error in RuntimeError without chaining so request code depends only on a stable application exception type.", "Translation can be valid, but suppressing the original cause discards the diagnostic evidence the requirement explicitly needs."),
        wrong("Return error from the except block so callers can decide whether to retry without paying the cost of exception propagation.", "Returning an exception changes the function contract and is easy for callers to mistake for a successful saved value." )
      ],
      correctIndex: 2,
      explanation: "Both forms retain the original failing frames, but raise error adds a new raise site in the handler. Bare raise propagates the active exception with its traceback unchanged.",
      principle: "When propagating the same exception from its handler, use bare raise to preserve the original traceback. When translating to a domain exception, chain the original cause explicitly so both abstraction and diagnosis survive.",
      correctedCode: "try:\n    repository.save(order)\nexcept DatabaseError:\n    logger.exception(\"save failed\")\n    raise"
    },
    {
      id: "errors-partial-transaction",
      title: "A failed second write leaves half a change",
      context: "Order insertion and inventory reservation use the same transactional database session and must commit together or have no effect.",
      code: "def place(order):\n    repository.insert(order)\n    inventory.reserve(order.items)\n    repository.commit()",
      question: "Which failure path is missing?",
      hint: "Consider inventory.reserve raising after the order insert succeeds.",
      answer: "A reservation failure can leave a partial order write. Use one transaction that commits only after both steps succeed.",
      distractors: [
        wrong("Move repository.commit immediately after insert so the order remains durable even if inventory cannot be reserved.", "That guarantees partial state rather than atomic placement, contradicting the requirement that both changes succeed or neither does."),
        wrong("Retry inventory.reserve in a loop while leaving the inserted order open until the provider eventually succeeds.", "An unbounded or long-running open transaction can hold locks, and retryability does not remove the need for a defined rollback path."),
        wrong("Catch the reservation exception and mark the order as pending so a background task can finish inventory allocation later.", "That is a different saga-style business workflow requiring explicit states and compensation; it cannot be introduced implicitly inside this atomic contract." )
      ],
      correctIndex: 1,
      explanation: "Because both writes share one transactional session, a reservation failure must roll back the earlier insert instead of leaving a partial order.",
      principle: "For operations that promise atomicity, review the first failure after each side effect and verify a rollback or compensation path. Success ordering alone does not define what persistent state remains after an exception.",
      correctedCode: "def place(order):\n    with repository.transaction():\n        repository.insert(order)\n        inventory.reserve(order.items)"
    },
    {
      id: "errors-timeout-meaning",
      title: "A timeout reported as not found",
      context: "Clients retry service-unavailable responses but do not retry a confirmed missing customer.",
      code: "def customer(customer_id):\n    try:\n        return provider.fetch(customer_id)\n    except (ProviderTimeout, ProviderNotFound):\n        raise CustomerNotFound(customer_id)",
      question: "What classification bug changes client behavior?",
      hint: "One exception is uncertain availability; the other is a definitive business result.",
      answer: "A timeout leaves existence unknown. Map not-found separately and preserve timeout as a retryable availability failure for clients.",
      distractors: [
        wrong("Map both provider failures to CustomerUnavailable so clients retry until either the customer appears or the provider recovers.", "A confirmed not-found result is not transient and should not trigger retries that waste capacity and delay a valid 404 response."),
        wrong("Return None for both exceptions so callers can use one falsy check instead of depending on provider-specific error classes.", "None still conflates uncertain provider availability with confirmed absence and makes correct retry behavior harder to express."),
        wrong("Catch Exception and inspect its message for the word timeout so new provider exception subclasses automatically receive retry behavior.", "Message parsing is brittle and broad catching can misclassify programming defects; stable exception types should drive recovery policy." )
      ],
      correctIndex: 3,
      explanation: "A timeout leaves the customer's existence unknown, while ProviderNotFound establishes an authoritative absent result.",
      principle: "Exception translation must preserve the recovery meaning of the original failure, especially retryable, permanent, and unknown outcomes. Do not collapse infrastructure uncertainty into a definitive business result.",
      correctedCode: "def customer(customer_id):\n    try:\n        return provider.fetch(customer_id)\n    except ProviderNotFound as error:\n        raise CustomerNotFound(customer_id) from error\n    except ProviderTimeout as error:\n        raise CustomerServiceUnavailable() from error"
    },
    {
      id: "errors-gather-results",
      title: "Exceptions returned as ordinary results",
      context: "Every upload must succeed before the batch is marked complete.",
      code: "async def upload_all(files):\n    results = await asyncio.gather(\n        *(upload(file) for file in files),\n        return_exceptions=True,\n    )\n    mark_complete(results)",
      question: "Which review prevents false success?",
      hint: "return_exceptions changes whether gather raises or returns failures.",
      answer: "gather returns exceptions as data here, yet the batch is marked complete. Reject exception results explicitly or let gather raise.",
      distractors: [
        wrong("Replace gather with create_task for each upload so exceptions remain attached to their tasks instead of appearing in the result list.", "Unawaited task exceptions can be lost or logged later, and the batch still needs an explicit policy before it can be marked complete."),
        wrong("Filter falsy values from results before mark_complete because failed coroutine results are represented as None by asyncio.gather.", "With return_exceptions enabled, failures are exception objects, which are truthy; a falsy filter would neither detect nor classify them."),
        wrong("Sort results by type so exception objects appear first and mark_complete can process them before successful upload responses.", "Ordering exception objects does not create failure handling. The completion path must explicitly reject or record unsuccessful uploads." )
      ],
      correctIndex: 2,
      explanation: "The gather call deliberately converts raised exceptions into returned values, and the next line treats the mixed list as successful output.",
      principle: "Whenever an API converts exceptions into data, reviewers must find the code that classifies those values before success is recorded. Error-collection modes are safe only with an explicit policy for partial failure.",
      correctedCode: "async def upload_all(files):\n    results = await asyncio.gather(*(upload(file) for file in files))\n    mark_complete(results)"
    },
    {
      id: "errors-permission-fallback",
      title: "Authorization failure becomes public data",
      context: "A private document may fall back to a public summary only when the private document truly does not exist.",
      code: "def read_document(user, document_id):\n    try:\n        return private_store.read(user, document_id)\n    except Exception:\n        return public_store.summary(document_id)",
      question: "What security-sensitive error handling is wrong?",
      hint: "Permission denied and not found require different fallback decisions.",
      answer: "Catching Exception turns denials and outages into fallback access. Catch only PrivateDocumentNotFound; propagate the rest.",
      distractors: [
        wrong("Log the caught exception before returning the public summary so security teams can detect when the fallback is used unexpectedly.", "Observability does not prevent the disclosure; unauthorized callers would still receive data after a permission failure."),
        wrong("Check that the public summary contains no body field so the fallback cannot expose the complete private document contents.", "Even metadata or a summary may be sensitive, and the core defect is treating denied access as permission to use another source."),
        wrong("Return an empty dictionary for every exception so callers receive no data while the storage service is unavailable.", "That avoids the fallback leak but still hides authorization, outages, and defects as a valid-looking empty document result." )
      ],
      correctIndex: 0,
      explanation: "Catching every exception makes permission denied indistinguishable from a missing private document and activates an unsafe fallback.",
      principle: "Fallbacks are recovery decisions and must be triggered only by the specific condition they are designed to recover from. Never let authorization denial, corruption, or infrastructure failure silently enter a less protected data path.",
      correctedCode: "def read_document(user, document_id):\n    try:\n        return private_store.read(user, document_id)\n    except PrivateDocumentNotFound:\n        return public_store.summary(document_id)"
    },
    {
      id: "errors-non-idempotent-retry",
      title: "A retry can create a second refund",
      context: "The payment provider may process a refund even when the client times out before receiving the response.",
      code: "def refund(payment_id, amount):\n    for _ in range(3):\n        try:\n            return provider.refund(payment_id, amount)\n        except TimeoutError:\n            continue\n    raise RefundUnavailable()",
      question: "Which failure ambiguity must be addressed?",
      hint: "A response timeout does not prove the provider did no work.",
      answer: "The refund outcome is unknown after timeout. Reuse one provider idempotency key across attempts and reconcile by that same key.",
      distractors: [
        wrong("Reduce the loop to one retry because a second duplicate refund is acceptable but three attempts create excessive financial exposure.", "Any duplicate refund violates the contract. A smaller retry count reduces probability but does not make the operation safe."),
        wrong("Retry only when the timeout occurs in under one second because a fast failure is more likely to happen before provider processing begins.", "Client-observed duration does not establish whether the remote service committed the operation; timing is not an idempotency guarantee."),
        wrong("Query the local payment row before each retry and stop if its status is already refunded.", "The local row may not know that the provider succeeded before the timeout. Without a stable remote operation identity, reconciliation can race or lag." )
      ],
      correctIndex: 3,
      explanation: "The provider's outcome is unknown after a timeout. Reissuing the refund as a new operation can apply the financial side effect again.",
      principle: "Retry an operation with side effects only when it is idempotent or carries a stable idempotency key across every attempt. When the remote outcome is uncertain, reconcile by operation identity before issuing new work.",
      correctedCode: "def refund(payment_id, amount, operation_id):\n    return retry_transient(\n        lambda: provider.refund(\n            payment_id, amount, idempotency_key=operation_id\n        ),\n        attempts=3,\n    )"
    },
    {
      id: "errors-lost-cause",
      title: "The domain error lacks an explicit cause",
      context: "The API exposes OrderSaveError, and error tooling requires the underlying DatabaseError to be available through __cause__.",
      code: "try:\n    repository.save(order)\nexcept DatabaseError:\n    raise OrderSaveError(order.id)",
      question: "Which change establishes the required causal contract?",
      hint: "Python supports explicit exception chaining during translation.",
      answer: "Catch DatabaseError as error and raise OrderSaveError(order.id) from error so the database failure becomes the explicit cause.",
      distractors: [
        wrong("Raise the original DatabaseError directly because preserving provider details is more important than exposing a stable domain exception.", "That leaks infrastructure coupling to API callers and abandons the stated OrderSaveError boundary instead of combining both needs."),
        wrong("Include str(error) in the OrderSaveError message so the original database exception no longer needs to remain in the traceback.", "A string loses the original type, structured attributes, and traceback, and may expose sensitive provider text to callers."),
        wrong("Log DatabaseError at warning level, then raise OrderSaveError from None so request logs contain one clean stack trace.", "Suppressing context makes the raised error easier to read but removes the causal chain needed to diagnose the failed database operation." )
      ],
      correctIndex: 1,
      explanation: "A new exception raised in an except block retains implicit context, but raise ... from error sets __cause__ explicitly for reliable boundary traversal.",
      principle: "Translate low-level exceptions at abstraction boundaries, but preserve causal evidence with explicit chaining. Callers receive a stable domain contract while operators retain the original type, location, and traceback.",
      correctedCode: "try:\n    repository.save(order)\nexcept DatabaseError as error:\n    raise OrderSaveError(order.id) from error"
    }
  ],
  6: [
    {
      id: "tests-boundary-empty",
      title: "The empty collection contract is untested",
      context: "The function returns the newest event or None when an account has no events.",
      code: "def test_newest_event():\n    events = [Event(at=10), Event(at=20)]\n    assert newest_event(events).at == 20",
      question: "Which next test protects the stated contract?",
      hint: "Exercise the smallest valid input that follows a different return path.",
      answer: "Add newest_event([]) is None. The current test never executes the promised no-event branch.",
      distractors: [
        wrong("Add one thousand events in random order to prove the implementation can find the maximum timestamp under realistic volume.", "Volume can expose performance but does not test the distinct empty-input return path promised by the contract."),
        wrong("Assert that the input list remains in its original order after the call so the helper cannot sort caller-owned data in place.", "Mutation safety may be useful, but it still leaves the explicit no-events behavior entirely unverified."),
        wrong("Add two events with equal timestamps and assert that the first event wins so tie behavior is deterministic.", "Tie behavior is another edge case, but the documented empty-list outcome is the missing primary contract branch." )
      ],
      correctIndex: 0,
      explanation: "The only test uses a non-empty list, so an implementation that crashes or returns the wrong sentinel for no events can still pass.",
      principle: "Derive tests from contract partitions rather than adding more examples to one happy path. Empty, single-element, boundary, invalid, and failure cases often execute distinct logic that representative normal data never reaches.",
      correctedCode: "def test_newest_event_returns_none_when_empty():\n    assert newest_event([]) is None"
    },
    {
      id: "tests-private-method",
      title: "The test specifies an implementation",
      context: "The public behavior is that approving an order persists approval and emits one event.",
      code: "def test_approve(mocker, service):\n    save = mocker.patch.object(service, '_save_approval')\n    emit = mocker.patch.object(service, '_emit_event')\n    service.approve(order)\n    save.assert_called_once()\n    emit.assert_called_once()",
      question: "What makes this test brittle?",
      hint: "Both assertions target private steps rather than observable outcomes.",
      answer: "Private-method assertions make correct refactors fail. Assert persisted approval and the emitted event instead.",
      distractors: [
        wrong("Patch approve itself and assert it was called with order so the test checks only the public method boundary.", "Mocking the method under test proves that the mock was invoked and exercises none of the required behavior."),
        wrong("Replace assert_called_once with exact call-order assertions so a future refactor cannot emit before persistence completes.", "That strengthens coupling to private sequencing and still does not prove either externally observable result occurred."),
        wrong("Use autospec on both private mocks so signature changes fail with a clear error instead of producing misleading test results.", "Autospec improves mock fidelity but preserves the fundamental problem: the test specifies internal structure rather than the contract." )
      ],
      correctIndex: 2,
      explanation: "The assertions observe private collaboration points, so reorganizing correct code can fail the test while broken outcomes may still pass.",
      principle: "Prefer assertions on public state changes, returned values, and durable interactions at owned boundaries. Mock implementation details only when that collaboration is itself the contract, not merely today's way of producing an outcome.",
      correctedCode: "def test_approve(repository, event_store, service):\n    service.approve(order)\n    assert repository.get(order.id).status == \"approved\"\n    assert event_store.events_for(order.id) == [OrderApproved(order.id)]"
    },
    {
      id: "tests-clock-boundary",
      title: "A test races the real clock",
      context: "Tokens expire exactly when expires_at is less than or equal to the current time.",
      code: "def test_expired_token():\n    token = Token(expires_at=datetime.now() + timedelta(milliseconds=1))\n    time.sleep(0.002)\n    assert token.expired()",
      question: "Which change makes the boundary deterministic?",
      hint: "The test controls delay but not scheduler timing or the clock read inside expired.",
      answer: "Control the clock and set expires_at equal to now. Test the exact <= boundary without sleeping.",
      distractors: [
        wrong("Increase sleep to one second so slow continuous-integration workers always pass the expiration boundary before asserting.", "A longer sleep slows the suite and still depends on scheduling and wall-clock behavior rather than controlling the boundary."),
        wrong("Retry the assertion until it passes or a one-second deadline expires so temporary scheduler delays do not make the test flaky.", "Polling hides nondeterminism and tests eventual time passage, not whether equality at the documented expiration instant is handled correctly."),
        wrong("Use time.monotonic to create expires_at so daylight-saving and system-clock adjustments cannot move the timestamp backward.", "Monotonic time can be appropriate internally, but mixing it with datetime requires a design change and the test still needs an injected controllable clock." )
      ],
      correctIndex: 1,
      explanation: "The test relies on real elapsed time and never directly exercises equality at the specified expiration boundary.",
      principle: "Tests for time-based behavior should control the clock and place data exactly on either side of the contract boundary. Sleeping makes tests slower and probabilistic while leaving the most important equality case implicit.",
      correctedCode: "def test_token_expires_at_boundary(fake_clock):\n    now = datetime(2026, 8, 30, tzinfo=timezone.utc)\n    fake_clock.set(now)\n    token = Token(expires_at=now, clock=fake_clock)\n    assert token.expired()"
    },
    {
      id: "tests-unordered-results",
      title: "A set result tested as an ordered list",
      context: "The API promises the unique permission names but deliberately does not promise their order.",
      code: "def test_permissions(user):\n    assert list(user.permissions()) == [\"read\", \"write\", \"share\"]",
      question: "What is over-specified by this assertion?",
      hint: "The contract guarantees membership, not iteration order.",
      answer: "List equality invents an order contract. Compare membership and cardinality so duplicates and missing permissions still fail.",
      distractors: [
        wrong("Sort the expected list but leave the actual result untouched so reviewers can see the canonical permission ordering in the test.", "Sorting only one side does not remove the accidental order dependency and can still fail for any different valid iteration order."),
        wrong("Change permissions to return a list in this exact order because deterministic APIs are always easier for callers and tests to consume.", "That expands the production contract solely to satisfy a brittle test and may add work that no caller requires."),
        wrong("Assert only that read is in the result because it is the minimum permission needed for the scenario under test.", "That becomes too weak: missing write or share and unexpected extra permissions would all pass despite violating the promised set." )
      ],
      correctIndex: 3,
      explanation: "Converting an unordered collection to a list and comparing sequence equality requires an order the API never promised.",
      principle: "Match the assertion shape to the contract: sequences for ordered results, sets for unordered membership, and multisets when duplicate counts matter. Extra precision in a test is harmful when it constrains behavior users do not rely on.",
      correctedCode: "def test_permissions(user):\n    actual = list(user.permissions())\n    assert len(actual) == 3\n    assert set(actual) == {\"read\", \"write\", \"share\"}"
    },
    {
      id: "tests-broad-exception",
      title: "Any failure satisfies the test",
      context: "Submitting a duplicate email must raise DuplicateEmailError with the normalized email attached.",
      code: "def test_duplicate_email(service):\n    with pytest.raises(Exception):\n        service.register(\"USER@example.com\")",
      question: "Which assertion gap could hide a regression?",
      hint: "A database outage or AttributeError would also satisfy the current context manager.",
      answer: "The broad exception assertion passes for unrelated defects. Assert DuplicateEmailError and verify its normalized-email context.",
      distractors: [
        wrong("Remove pytest.raises and assert the returned user is None because duplicate registration is a normal invalid-input outcome.", "That changes the documented exception contract and can make callers overlook a failed registration as an ordinary missing value."),
        wrong("Capture Exception as error and assert that its message contains duplicate so the test remains independent of the concrete error class.", "Message text is brittle, and unrelated exceptions can contain the word; the domain type is an intentional part of the contract."),
        wrong("Mock the repository to raise a generic exception so the test no longer depends on preexisting duplicate-email fixture data.", "Forcing a generic infrastructure error makes the test even less representative of the required domain translation." )
      ],
      correctIndex: 2,
      explanation: "pytest.raises(Exception) treats any ordinary exception as success, including programming errors and infrastructure failures.",
      principle: "Failure-path tests should assert the narrow domain error and the context callers need to recover or report it. Broad exception assertions can turn unrelated breakage into a passing test.",
      correctedCode: "def test_duplicate_email(service):\n    with pytest.raises(DuplicateEmailError) as raised:\n        service.register(\"USER@example.com\")\n    assert raised.value.email == \"user@example.com\""
    },
    {
      id: "tests-shared-fixture",
      title: "One test mutates another test's fixture",
      context: "The module-scoped base_order fixture is reused to reduce expensive setup.",
      code: "@pytest.fixture(scope=\"module\")\ndef base_order():\n    return Order(items=[])\n\ndef test_add_item(base_order):\n    base_order.items.append(Item(\"A\"))\n    assert len(base_order.items) == 1",
      question: "What isolation issue should the review flag?",
      hint: "The mutable Order instance survives for every test in the module.",
      answer: "The module-scoped mutable order keeps changes between tests, making results order-dependent. Return a fresh order per test or copy a truly immutable template.",
      distractors: [
        wrong("Clear base_order.items at the end of this test so later tests receive the same empty state without repeating construction.", "Cleanup can be skipped after assertion failures and forces every mutating test to know shared-fixture restoration rules."),
        wrong("Mark every test using base_order as serial so parallel execution cannot mutate the same order at the same time.", "Serial execution prevents simultaneous access but not state leakage from one completed test into the next."),
        wrong("Move the append into fixture setup so all tests consistently receive an order containing Item A.", "That changes the baseline for unrelated tests and still shares one mutable object whose later mutations accumulate." )
      ],
      correctIndex: 0,
      explanation: "A module-scoped fixture is created once, so appending to its list permanently changes the object seen by subsequent tests.",
      principle: "Tests should own their mutable fixtures unless shared state is the behavior under test. Fresh construction is usually cheaper than diagnosing order-dependent failures and hidden coupling across a suite.",
      correctedCode: "@pytest.fixture\ndef base_order():\n    return Order(items=[])"
    },
    {
      id: "tests-invariant",
      title: "Examples miss the conservation rule",
      context: "split_amount divides any nonnegative number of cents among a positive number of recipients.",
      code: "def test_split_amount():\n    assert split_amount(100, 3) == [34, 33, 33]\n    assert split_amount(10, 2) == [5, 5]",
      question: "Which additional test gives broader confidence?",
      hint: "State what must remain true for every valid amount and recipient count.",
      answer: "Add a property test asserting every share is nonnegative, lengths match recipients, and shares always sum to the original cents.",
      distractors: [
        wrong("Add the exact output for every amount from zero through one hundred so each small monetary case has a fixed expected list.", "A large example table is costly to maintain, over-specifies distribution order, and still covers only a narrow input range."),
        wrong("Mock integer division and remainder so the test verifies split_amount invokes both arithmetic operations for uneven amounts.", "That couples the test to an implementation and does not prove the resulting allocation conserves value or has valid shares."),
        wrong("Assert only that no share differs from the first by more than one because fairness is the most important rule of splitting.", "Fairness is useful but insufficient: an implementation could satisfy that condition while losing cents or returning the wrong number of shares." )
      ],
      correctIndex: 3,
      explanation: "The two examples are valuable, but invariant-based generated cases exercise a much larger input space without prescribing one implementation.",
      principle: "When a function has mathematical invariants, combine a few readable examples with property tests over many valid inputs. Invariants catch whole classes of defects while avoiding brittle enumeration of every exact output.",
      correctedCode: "@given(cents=st.integers(min_value=0), recipients=st.integers(min_value=1, max_value=100))\ndef test_split_preserves_value(cents, recipients):\n    shares = split_amount(cents, recipients)\n    assert len(shares) == recipients\n    assert all(share >= 0 for share in shares)\n    assert sum(shares) == cents"
    },
    {
      id: "tests-concurrency-sleep",
      title: "A race test that only hopes for overlap",
      context: "Two workers must not both create the same idempotency record; one should report created and the other duplicate.",
      code: "def test_create_once(service):\n    first = Thread(target=service.create_once, args=(\"key\",))\n    second = Thread(target=service.create_once, args=(\"key\",))\n    first.start(); second.start()\n    time.sleep(0.1)\n    assert repository.count(\"key\") == 1",
      question: "What makes this concurrency test unreliable?",
      hint: "Sleeping does not prove either thread reached the contested operation.",
      answer: "The test neither controls the race nor observes worker failures. Force the contested interleaving, await both outcomes, and assert one creation and one duplicate.",
      distractors: [
        wrong("Increase the sleep to one second so both threads have enough time to finish on slower continuous-integration machines.", "More waiting reduces but never removes scheduler uncertainty and still does not force both operations through the race window."),
        wrong("Run the same test one hundred times so a naturally occurring interleaving eventually exposes duplicate insertion.", "Repetition makes the suite slower and probabilistic; a passing run still cannot prove that the contested interleaving occurred."),
        wrong("Start the second thread before the first so the duplicate request consistently arrives while the original operation is incomplete.", "Start order does not control scheduling or internal progress. Either thread may complete before the other reaches the shared state." )
      ],
      correctIndex: 1,
      explanation: "The assertion may run before either thread finishes, and the scheduler may serialize both calls so the intended race is never exercised.",
      principle: "Concurrency tests should coordinate the exact contested boundary with barriers, events, or controlled fakes and wait for every worker to finish. Wall-clock sleeps cannot establish a specific interleaving or completion state.",
      correctedCode: "def test_create_once(service, barrier):\n    service.before_insert_barrier = barrier\n    with ThreadPoolExecutor(max_workers=2) as pool:\n        futures = [pool.submit(service.create_once, \"key\") for _ in range(2)]\n        results = [future.result(timeout=2) for future in futures]\n    assert sorted(results) == [False, True]\n    assert repository.count(\"key\") == 1"
    }
  ],
  7: [
    {
      id: "time-list-membership",
      title: "A linear lookup inside the main loop",
      context: "Both collections can contain hundreds of thousands of identifiers.",
      code: "def missing_ids(source_ids, known_ids):\n    return [item_id for item_id in source_ids if item_id not in known_ids]",
      question: "Which review addresses the scaling risk?",
      hint: "Estimate the cost of membership when known_ids is a list.",
      answer: "If known_ids is a list, every membership check scans it and total work is O(n × m). Build a set once for average O(n + m) work.",
      distractors: [
        wrong("Sort source_ids before the comprehension so missing identifiers are produced in stable order and repeated values are adjacent.", "Sorting adds O(n log n) work but does not change the linear scan through known_ids performed for every source identifier."),
        wrong("Use a generator expression instead of a list comprehension so results are lazy and the algorithm completes before memory becomes the bottleneck.", "Laziness can reduce output memory but every consumed result still performs the same O(m) list membership lookup."),
        wrong("Process source_ids in fixed-size batches so each comprehension scans only a bounded number of identifiers at one time.", "Batching changes peak memory and scheduling, not total comparisons; every identifier still scans the full known_ids list." )
      ],
      correctIndex: 0,
      explanation: "List membership is linear in the known list size, and placing it inside a loop multiplies the two input cardinalities.",
      principle: "For membership-heavy algorithms, choose a data structure whose lookup complexity matches the surrounding loop. Paying once to build a set is usually worthwhile when the same collection is queried many times.",
      correctedCode: "def missing_ids(source_ids, known_ids):\n    known = set(known_ids)\n    return [item_id for item_id in source_ids if item_id not in known]"
    },
    {
      id: "time-sort-each-iteration",
      title: "The same list is sorted repeatedly",
      context: "scores does not change while the function creates one percentile row for each requested threshold.",
      code: "def percentiles(scores, thresholds):\n    rows = []\n    for threshold in thresholds:\n        ordered = sorted(scores)\n        rows.append(select_percentile(ordered, threshold))\n    return rows",
      question: "What repeated work should the review remove?",
      hint: "The sorted order is independent of threshold.",
      answer: "scores never changes, so sort it once before the threshold loop instead of repeating O(n log n) work.",
      distractors: [
        wrong("Sort thresholds before the loop so percentile requests progress monotonically and select_percentile can reuse its last return value.", "Threshold order may help a redesigned selector, but the current code still sorts the entire scores input during every iteration."),
        wrong("Replace sorted with scores.sort because in-place sorting avoids allocating a new ordered list for every threshold.", "That still performs repeated sorts and unexpectedly mutates caller-owned scores; moving one non-mutating sort outside is both faster and safer."),
        wrong("Cache select_percentile by threshold so repeated threshold values return without traversing the ordered scores again.", "Duplicate thresholds may benefit, but the dominant sort already happens before the cached selection and remains repeated for distinct values." )
      ],
      correctIndex: 2,
      explanation: "The loop invariant sorted order is recomputed for every threshold, multiplying an O(n log n) operation by the threshold count.",
      principle: "Identify expensive loop-invariant work and move it to the narrowest scope where its inputs actually change. Complexity reviews should separate one-time preparation from per-item work and include both cardinalities.",
      correctedCode: "def percentiles(scores, thresholds):\n    ordered = sorted(scores)\n    return [select_percentile(ordered, threshold) for threshold in thresholds]"
    },
    {
      id: "time-recursive-slices",
      title: "Linear recursion with quadratic copying",
      context: "values may contain one million numbers, and the helper only needs to sum them.",
      code: "def total(values):\n    if not values:\n        return 0\n    return values[0] + total(values[1:])",
      question: "Which complexity issue is most important?",
      hint: "Each values[1:] creates a new list whose size shrinks by one.",
      answer: "Each recursive slice copies the remaining list, creating O(n²) work. Use sum or one iterative pass.",
      distractors: [
        wrong("Cache total with lru_cache so identical suffixes reached by different calls are summed only once across requests.", "Lists are unhashable, and each slice is a new value; caching would add memory without eliminating the copying that creates each suffix."),
        wrong("Read values[-1] and recurse on values[:-1] so Python copies the shorter prefix after processing the final element.", "Prefix slicing still copies n-1, n-2, and so on, producing the same quadratic work and recursion depth."),
        wrong("Raise the recursion limit to exceed one million so the algorithm can process the full production input without RecursionError.", "A larger limit does not fix quadratic copying and risks exhausting the call stack; iteration is the appropriate structure." )
      ],
      correctIndex: 1,
      explanation: "The total number of copied elements is (n-1) + (n-2) + ... + 1, which grows quadratically.",
      principle: "Account for the cost of creating slices and temporary collections inside recursion, not just the number of calls. Passing indexes or iterating directly preserves linear algorithms that repeated copying can quietly turn quadratic.",
      correctedCode: "def total(values):\n    return sum(values)"
    },
    {
      id: "time-top-k-sort",
      title: "Sorting everything to keep ten rows",
      context: "The dashboard needs only the ten highest scores from tens of millions of records.",
      code: "def top_ten(records):\n    return sorted(records, key=lambda row: row.score, reverse=True)[:10]",
      question: "What algorithm better matches the output size?",
      hint: "The required result k is much smaller than the input n.",
      answer: "A full sort costs O(n log n) even though k is ten. Use heapq.nlargest for roughly O(n log k) work and bounded candidate storage.",
      distractors: [
        wrong("Reverse records before sorting so high scores that arrived recently are closer to their final positions and TimSort finishes in linear time.", "Arrival order provides no guarantee of score order; reversing does not reliably create runs or change the full-sort worst case."),
        wrong("Slice records to the first ten before sorting so the function orders only the number of rows it ultimately returns.", "That ignores higher scores later in the input and returns an incorrect top ten unless the input is already ordered by score."),
        wrong("Convert records to a set before sorting so duplicates are removed and fewer elements participate in the O(n log n) operation.", "Rows may be unhashable, duplicate records may be meaningful, and worst-case cardinality remains n with the same sorting strategy." )
      ],
      correctIndex: 3,
      explanation: "Sorting establishes an order for every record, while the contract only needs a small fixed-size extreme subset.",
      principle: "Let the requested output size influence algorithm choice. For top-k work where k is far smaller than n, a bounded heap avoids paying to order elements that the caller will immediately discard.",
      correctedCode: "from heapq import nlargest\n\ndef top_ten(records):\n    return nlargest(10, records, key=lambda row: row.score)"
    },
    {
      id: "time-prefix-sum",
      title: "Every prefix is summed from the start",
      context: "The chart plots a running total for every one of several million daily values.",
      code: "def running_totals(values):\n    return [sum(values[:index]) for index in range(1, len(values) + 1)]",
      question: "Which review identifies the growth rate?",
      hint: "Count how many elements sum reads across all prefixes.",
      answer: "Each prefix slice and sum repeats earlier work, producing O(n²) time. Maintain one cumulative total for an O(n) pass.",
      distractors: [
        wrong("Replace range with enumerate so the comprehension avoids allocating the sequence of prefix indexes before summing.", "range is already lazy, and changing index generation does not remove repeated slicing and summing of prior elements."),
        wrong("Use tuple(values[:index]) before sum so immutable prefixes can be reused safely by Python's internal numeric implementation.", "That adds another allocation and Python does not memoize sums of equal tuples; every prefix is still rebuilt and traversed."),
        wrong("Compute the prefixes in reverse order so the largest sum is calculated first and smaller sums can benefit from warmed CPU caches.", "Cache locality cannot overcome repeatedly traversing quadratic total elements, and the code does not reuse the previous result." )
      ],
      correctIndex: 2,
      explanation: "The function processes 1 + 2 + ... + n values and creates equally large total slice copies across the comprehension.",
      principle: "Running aggregates should update state from the previous result instead of recomputing each prefix. Whenever outputs overlap heavily, look for a cumulative, dynamic, or incremental formulation that reuses completed work.",
      correctedCode: "from itertools import accumulate\n\ndef running_totals(values):\n    return list(accumulate(values))"
    },
    {
      id: "time-repeated-concatenation",
      title: "A list rebuilt for every page",
      context: "A backfill may collect thousands of pages before returning the complete record list.",
      code: "def collect_pages(pages):\n    records = []\n    for page in pages:\n        records = records + page.records\n    return records",
      question: "What hidden copying should be removed?",
      hint: "List addition creates a new list containing all prior records each time.",
      answer: "List addition recopies the growing prefix on every page. Use records.extend for linear accumulation.",
      distractors: [
        wrong("Prepend each page with page.records + records so newer pages are copied before the larger accumulated list.", "Both forms allocate and copy the entire combined list each time; prepending also reverses required page order."),
        wrong("Convert records to a tuple after each page so previously accumulated elements cannot be mutated while the backfill runs.", "Tuple concatenation also copies the entire prefix and adds more conversions, worsening rather than eliminating repeated work."),
        wrong("Use copy.copy(records) before concatenation so each iteration clearly owns the list it is about to replace.", "List addition already creates a new list. An extra shallow copy doubles unnecessary prefix copying without changing semantics." )
      ],
      correctIndex: 0,
      explanation: "Each concatenation allocates a new list and copies all records accumulated so far before adding the next page.",
      principle: "Repeated concatenation of a growing immutable or newly allocated sequence can turn linear accumulation into quadratic copying. Use an append or extend builder and construct the final value once.",
      correctedCode: "def collect_pages(pages):\n    records = []\n    for page in pages:\n        records.extend(page.records)\n    return records"
    },
    {
      id: "time-list-index-loop",
      title: "Finding every position by rescanning",
      context: "The function emits one indexed row for every item, including duplicate values.",
      code: "def indexed(items):\n    return [(items.index(item), item) for item in items]",
      question: "Which issue affects both speed and correctness?",
      hint: "list.index starts at the beginning and returns the first equal match.",
      answer: "index rescans the list for every item, making O(n²) work, and duplicates receive the same first position. Use enumerate for one correct pass.",
      distractors: [
        wrong("Cache items.index results by item value so repeated duplicates avoid another scan and keep a stable index across the output.", "That preserves the incorrect first-index behavior for duplicates and still requires a potentially large value-keyed cache."),
        wrong("Sort items before the comprehension so equal values are adjacent and index can locate each duplicate more efficiently.", "list.index still starts at position zero, sorting changes original positions, and duplicate values still report one shared index."),
        wrong("Call items.index(item, previous_index) so the search resumes after the last match while retaining the original comprehension.", "Managing state inside a comprehension is awkward and unnecessary; enumerate already provides exact positions in linear time." )
      ],
      correctIndex: 3,
      explanation: "Each list.index call performs a linear search and returns the first equal element, not necessarily the current iteration position.",
      principle: "When a loop needs the current position, obtain it from the traversal rather than searching the collection for the current value. Enumeration is linear and remains correct when values repeat.",
      correctedCode: "def indexed(items):\n    return list(enumerate(items))"
    },
    {
      id: "time-nested-any",
      title: "Every order scans every blocked customer",
      context: "The service filters millions of orders against a large collection of blocked customer IDs.",
      code: "def allowed_orders(orders, blocked_ids):\n    return [\n        order for order in orders\n        if not any(order.customer_id == blocked for blocked in blocked_ids)\n    ]",
      question: "What should the reviewer recommend?",
      hint: "The inner any restarts its scan for every order.",
      answer: "The nested scan is O(orders × blocked_ids). Build a blocked set once and perform one average O(1) membership check per order.",
      distractors: [
        wrong("Move the any expression into a helper named is_blocked so the comprehension remains readable as filtering logic grows.", "A helper improves readability but retains the same full blocked-ID scan for every order unless its data structure changes."),
        wrong("Reverse the loops to iterate blocked IDs first and remove matching orders from the result as they are discovered.", "That still compares the two populations and adds costly removals or extra state; it does not achieve linear membership filtering."),
        wrong("Short-circuit before any when order.customer_id is falsy so orders without a customer identifier avoid the blocked scan.", "That may help a small special case but leaves the dominant product of both large cardinalities and may mishandle invalid IDs." )
      ],
      correctIndex: 1,
      explanation: "The generator inside any walks blocked_ids for each order until it finds a match or reaches the end.",
      principle: "Nested loops hidden inside comprehensions, any, all, and helper calls still multiply their input cardinalities. Promote stable lookup collections into indexes such as sets or dictionaries before the outer traversal.",
      correctedCode: "def allowed_orders(orders, blocked_ids):\n    blocked = set(blocked_ids)\n    return [order for order in orders if order.customer_id not in blocked]"
    }
  ],
  8: [
    {
      id: "space-unbounded-queue",
      title: "A producer can outrun memory",
      context: "The reader can parse events much faster than the remote writer can persist them during an outage.",
      code: "queue = asyncio.Queue()\n\nasync def produce(stream):\n    async for event in stream:\n        await queue.put(event)",
      question: "Which memory risk should block deployment?",
      hint: "The default asyncio queue has no item limit.",
      answer: "A fast producer can fill unlimited memory. Give the queue a capacity so put applies backpressure.",
      distractors: [
        wrong("Use queue.put_nowait so the producer avoids suspended coroutine frames while it is reading a high-volume event stream.", "Without a bound, put_nowait still grows memory; with a bound it raises instead of providing the required cooperative backpressure."),
        wrong("Run more producer tasks so parsing finishes sooner and event objects spend less total time waiting in the queue.", "Additional producers widen the rate mismatch and can fill memory faster when persistence remains the bottleneck."),
        wrong("Call gc.collect after every thousand puts so unreachable event objects are reclaimed before the queue reaches process limits.", "Queued events are still strongly referenced and therefore reachable; garbage collection cannot free required backlog entries." )
      ],
      correctIndex: 0,
      explanation: "asyncio.Queue defaults to maxsize=0, meaning unlimited capacity. Backlog grows with the rate difference between producer and consumer.",
      principle: "Every in-memory queue between components with independent rates needs an explicit capacity and overload policy. Bounded queues convert memory growth into backpressure that upstream code can observe and manage.",
      correctedCode: "MAX_BUFFERED_EVENTS = 1_000  # derived from the worker memory budget\nqueue = asyncio.Queue(maxsize=MAX_BUFFERED_EVENTS)\n\nasync def produce(stream):\n    async for event in stream:\n        await queue.put(event)"
    },
    {
      id: "space-csv-materialization",
      title: "The import loads the entire file",
      context: "Customer CSV files can exceed twenty gigabytes, and each row can be validated independently.",
      code: "def import_csv(path):\n    with open(path, newline=\"\") as handle:\n        rows = list(csv.DictReader(handle))\n    for row in rows:\n        validate_and_save(row)",
      question: "What memory change fits the processing contract?",
      hint: "DictReader already yields one row at a time.",
      answer: "list loads every row unnecessarily. Iterate DictReader inside the with block to keep memory bounded.",
      distractors: [
        wrong("Convert rows to a tuple instead of a list so the imported records use an immutable container with lower memory overhead.", "A tuple still retains every row dictionary and is not meaningfully bounded; immutability does not enable streaming."),
        wrong("Close the file before validation as the current code does so the operating-system buffer is released before row processing begins.", "Closing releases the file handle but requires all parsed row dictionaries to remain in memory, which is the dominant cost."),
        wrong("Read the CSV into a pandas DataFrame because columnar storage is more compact than millions of independent Python dictionaries.", "A DataFrame may reduce overhead but still materializes the full twenty-gigabyte dataset when the contract supports one-pass processing." )
      ],
      correctIndex: 2,
      explanation: "csv.DictReader is an iterator, but wrapping it in list retains every parsed row until the entire import finishes.",
      principle: "Preserve streaming interfaces when each item can be processed independently. Materialize only when later logic genuinely requires random access, reordering, or multiple passes and the maximum size is explicitly bounded.",
      correctedCode: "def import_csv(path):\n    with open(path, newline=\"\") as handle:\n        for row in csv.DictReader(handle):\n            validate_and_save(row)"
    },
    {
      id: "space-bytes-slices",
      title: "Each chunk copies payload bytes",
      context: "Payloads can be several gigabytes and the checksum function accepts any bytes-like buffer.",
      code: "def checksums(payload, size):\n    return [checksum(payload[start:start + size])\n            for start in range(0, len(payload), size)]",
      question: "Which allocation should the review remove?",
      hint: "Slicing bytes creates a new bytes object containing copied data.",
      answer: "Each bytes slice copies data. Use memoryview slices or a streaming reader for bounded, zero-copy access.",
      distractors: [
        wrong("Increase size so the comprehension creates fewer slice objects and therefore reduces Python object overhead.", "Larger slices reduce object count but increase each copy; across the run, the payload bytes are still copied and peak allocation can worsen."),
        wrong("Convert payload to bytearray before slicing because mutable buffers can share their underlying storage across child slices.", "bytearray slicing also creates copies, and converting an existing bytes payload duplicates the entire input before processing."),
        wrong("Run checksum calls concurrently so copied chunks are released sooner as workers complete their calculations.", "Concurrency can keep several copied chunks alive simultaneously and increase peak memory without changing slice semantics." )
      ],
      correctIndex: 1,
      explanation: "A bytes slice allocates and copies the selected range, while memoryview can expose a zero-copy window over the same buffer.",
      principle: "For large binary payloads, review whether slicing creates copies or views in the specific type being used. Prefer streaming or zero-copy views when consumers only read bounded regions sequentially.",
      correctedCode: "def checksums(payload, size):\n    view = memoryview(payload)\n    return [checksum(view[start:start + size])\n            for start in range(0, len(view), size)]"
    },
    {
      id: "space-unbounded-cache",
      title: "A cache with no eviction policy",
      context: "The service receives effectively unique search queries over its lifetime.",
      code: "@lru_cache(maxsize=None)\ndef search(query):\n    return expensive_search(query)",
      question: "What production behavior should the review flag?",
      hint: "Every distinct argument becomes a retained cache entry.",
      answer: "maxsize=None retains every unique query and result for process lifetime. Remove this low-hit cache or apply a measured bound plus an explicit freshness policy.",
      distractors: [
        wrong("Hash query before calling search so long user strings consume a fixed amount of memory as cache keys.", "Shorter keys do not bound the number or size of cached results, and hashing introduces collision and privacy-design questions."),
        wrong("Call search.cache_clear after every successful request so no stale result remains for a later user.", "Clearing after each call removes all caching benefit and is a fragile global side effect rather than a bounded policy."),
        wrong("Cache only queries longer than ten characters because short common terms are inexpensive enough to recompute.", "Length does not bound distinct long queries or result size, so memory can still grow without limit." )
      ],
      correctIndex: 3,
      explanation: "maxsize=None disables LRU eviction. High-cardinality query keys cause the cache and all result objects to grow for the process lifetime.",
      principle: "A production cache needs explicit bounds for entry count or weight plus a freshness policy. Cardinality, value size, and request diversity determine memory risk more than whether caching improves a benchmark.",
      correctedCode: "@lru_cache(maxsize=2_000)  # add invalidation if results can become stale\ndef search(query):\n    return expensive_search(query)"
    },
    {
      id: "space-tee-buffer",
      title: "One tee consumer lags behind",
      context: "audit_events may contain millions of independent entries; each event may be validated immediately before that same event is archived.",
      code: "def process(audit_events):\n    for_validation, for_archive = itertools.tee(audit_events, 2)\n    validate_all(for_validation)\n    archive_all(for_archive)",
      question: "Which hidden buffer can grow large?",
      hint: "tee must remember items consumed by one iterator until the other catches up.",
      answer: "tee retains every event until the lagging archival pass consumes it. Process validation and archival together in one pass.",
      distractors: [
        wrong("Reverse validation and archival so the tee buffer contains serialized archive responses rather than full audit event objects.", "tee buffers the original input items regardless of which consumer leads; sequential full passes still retain the entire lag."),
        wrong("Create the tee iterators inside each helper so their internal buffering becomes eligible for collection when that helper returns.", "The second pass still needs every original item, so the buffering must survive until it consumes them; relocating creation does not remove the lag."),
        wrong("Increase the tee count to three and dedicate one iterator to monitoring buffer progress during long-running imports.", "Each additional iterator creates another consumer position and can increase retention; observation does not bound the underlying buffer." )
      ],
      correctIndex: 2,
      explanation: "itertools.tee stores the gap between consumers. A complete first pass followed by a second pass makes that gap the full input.",
      principle: "Duplicating an iterator does not duplicate its source for free; lagging consumers require buffered history. Use one-pass fan-out or explicit bounded storage when consumers progress at different rates.",
      correctedCode: "def process(audit_events):\n    for event in audit_events:\n        validate(event)\n        archive(event)"
    },
    {
      id: "space-log-buffer",
      title: "All log lines wait in memory",
      context: "A diagnostics export may contain days of logs and can stream directly to the HTTP response.",
      code: "def export_logs(entries):\n    lines = [format_entry(entry) for entry in entries]\n    return \"\\n\".join(lines)",
      question: "What peak-memory problem should be reviewed?",
      hint: "Both the list of strings and the final joined string coexist near return.",
      answer: "The formatted-line list and joined result coexist at peak. Yield each encoded line directly to the response.",
      distractors: [
        wrong("Convert the formatted-line list to a tuple before join so its fixed size lets join reuse the tuple's storage.", "A tuple still retains every line, and join must allocate the complete output; immutability does not enable storage reuse."),
        wrong("Call join on a generator expression so Python receives lines lazily without ever storing all formatted strings.", "str.join must determine and assemble the complete result, so it materializes or retains all components and allocates one full string."),
        wrong("Intern each formatted line before adding it to lines so repeated messages share storage across the export.", "Log lines often differ by timestamps and identifiers, and interning unbounded content can increase long-lived memory retention." )
      ],
      correctIndex: 0,
      explanation: "The list retains all line strings, then join allocates the final output while the component strings are still alive.",
      principle: "When the destination supports streaming, do not construct an unbounded complete response in memory. Track how many full and partial copies coexist at peak, not only the size of the final value.",
      correctedCode: "def export_logs(entries):\n    for entry in entries:\n        yield (format_entry(entry) + \"\\n\").encode()"
    },
    {
      id: "space-full-decompression",
      title: "Compressed input expands all at once",
      context: "Archives are small on disk but can expand to hundreds of gigabytes of newline-delimited JSON.",
      code: "def import_archive(path):\n    data = gzip.open(path, \"rb\").read()\n    for line in data.splitlines():\n        save(json.loads(line))",
      question: "Which review addresses decompression memory?",
      hint: "read and splitlines each retain large representations of the expanded data.",
      answer: "read expands the full archive and splitlines creates another collection of records. Iterate the gzip file line by line and close it with a context manager.",
      distractors: [
        wrong("Read the compressed file into memory first, then call gzip.decompress so disk access finishes before CPU-heavy parsing begins.", "That retains both the complete compressed input and complete expanded output and still prevents streaming."),
        wrong("Delete data immediately after splitlines so the expanded byte buffer is reclaimed while individual lines are processed.", "splitlines itself creates and retains all line objects, so peak memory is already large and the full collection remains."),
        wrong("Increase the gzip compression level for future archives so every imported file occupies less memory before decompression.", "Compression level affects stored size, not the expanded data size that read materializes in the process." )
      ],
      correctIndex: 3,
      explanation: "The implementation materializes the entire decompressed archive and then all split line objects before processing begins.",
      principle: "Compression reduces transport and storage size, not the size of expanded data in memory. Preserve streaming through decompression, parsing, and persistence so each stage holds only bounded chunks.",
      correctedCode: "def import_archive(path):\n    with gzip.open(path, \"rt\") as handle:\n        for line in handle:\n            save(json.loads(line))"
    },
    {
      id: "space-group-all",
      title: "Grouping retains every event",
      context: "The job needs only a count per customer and input contains billions of events.",
      code: "def counts(events):\n    grouped = {}\n    for event in events:\n        grouped.setdefault(event.customer_id, []).append(event)\n    return {key: len(items) for key, items in grouped.items()}",
      question: "What retained data is unnecessary?",
      hint: "The final output uses only each list length, never the event objects.",
      answer: "The lists retain every event just to count them. Increment an integer per customer so memory grows with unique customers rather than total events.",
      distractors: [
        wrong("Convert each customer list to a tuple after processing so grouped values use immutable, compact containers during the final comprehension.", "The tuples still retain every event and conversion briefly creates another container, increasing peak memory."),
        wrong("Store only event.id in each list because identifiers are smaller than complete event objects and remain sufficient for deduplication.", "The contract needs counts, not identities or deduplication; retaining one ID per event still grows with billions of inputs."),
        wrong("Delete each customer list immediately after its length is added to the result dictionary in the final comprehension.", "Deletion happens only after the entire input has already been grouped and peak memory has already retained every event." )
      ],
      correctIndex: 1,
      explanation: "The grouping lists keep one reference per event even though only aggregate counts are returned.",
      principle: "Store the smallest state required for the final result. Aggregations should retain counters, sums, or bounded summaries rather than raw items when later stages never inspect those items again.",
      correctedCode: "from collections import Counter\n\ndef counts(events):\n    result = Counter()\n    for event in events:\n        result[event.customer_id] += 1\n    return dict(result)"
    }
  ],
  9: [
    {
      id: "concurrency-check-then-insert",
      title: "Two workers both pass the existence check",
      context: "At most one idempotency record may exist for each operation key.",
      code: "def create_once(key, value):\n    if not repository.exists(key):\n        repository.insert(key, value)\n        return True\n    return False",
      question: "Which review identifies the race?",
      hint: "The check and insert are separate operations that can interleave.",
      answer: "Both workers can pass the check. Enforce a unique key and use one atomic insert-or-conflict operation.",
      distractors: [
        wrong("Repeat repository.exists immediately before insert so a worker has a second chance to observe the competing record.", "Another worker can still interleave after the second check. Repeating a non-atomic check narrows but never closes the race."),
        wrong("Add a process-level threading.Lock around the function so workers in this Python process serialize the two repository calls.", "A local lock does not coordinate other processes, hosts, or independent services writing to the same database."),
        wrong("Sleep for a random few milliseconds after exists so concurrent workers are unlikely to reach insert at the same time.", "Random delay changes probability but provides no correctness guarantee and can actually widen the race window." )
      ],
      correctIndex: 0,
      explanation: "The existence read and insertion are not atomic, so multiple workers can make the same decision from the same stale state.",
      principle: "Check-then-act logic over shared state is safe only when the check and mutation are one atomic operation or protected by a shared authority. Put uniqueness and conditional writes at the storage layer that all workers use.",
      correctedCode: "def create_once(key, value):\n    try:\n        repository.insert(key, value)  # unique key constraint\n        return True\n    except DuplicateKeyError:\n        return False"
    },
    {
      id: "concurrency-blocking-sleep",
      title: "One retry pauses the whole event loop",
      context: "The coroutine runs in an asyncio service that handles many concurrent requests.",
      code: "async def fetch_with_retry():\n    try:\n        return await client.fetch()\n    except TransientError:\n        time.sleep(1)\n        return await client.fetch()",
      question: "What concurrency defect should be raised?",
      hint: "time.sleep blocks the current thread rather than yielding control.",
      answer: "time.sleep freezes the event loop. Use await asyncio.sleep with a bounded retry policy.",
      distractors: [
        wrong("Move time.sleep before the first fetch so all callers wait predictably before creating network load on the provider.", "That blocks every request even when no retry is needed and still freezes unrelated coroutines on the event-loop thread."),
        wrong("Reduce the sleep to ten milliseconds so blocking remains below the service's typical latency budget.", "High concurrency multiplies even short blocking calls, and the event loop still cannot schedule other work during each sleep."),
        wrong("Run client.fetch with asyncio.to_thread so both the network request and the existing sleep execute outside the event loop.", "Moving an async client call into a worker thread is unnecessary and can violate its event-loop affinity; only the delay needs a nonblocking primitive." )
      ],
      correctIndex: 2,
      explanation: "time.sleep blocks the single event-loop thread, preventing all other ready coroutines from running for the delay duration.",
      principle: "Code running on an event loop must yield during waiting rather than block the loop thread. Audit sleeps, synchronous I/O, locks, and CPU work inside async functions because one blocking call delays every coroutine sharing that loop.",
      correctedCode: "async def fetch_with_retry():\n    try:\n        return await client.fetch()\n    except TransientError:\n        await asyncio.sleep(1)\n        return await client.fetch()"
    },
    {
      id: "concurrency-orphan-task",
      title: "A background failure has no owner",
      context: "The account update and audit outbox use the same async database transaction; success requires the audit obligation to be durable before the request ends.",
      code: "async def update_account(account):\n    await repository.save(account)\n    asyncio.create_task(audit.publish(account.id))\n    return account",
      question: "Which lifecycle problem should block this change?",
      hint: "No code retains or awaits the created task.",
      answer: "create_task leaves publication with no completion owner or durable retry. Atomically save the account and an outbox record before returning success.",
      distractors: [
        wrong("Store the task in a module-level list so garbage collection cannot remove it before audit.publish finishes.", "Retaining references does not observe failures, provide retries, bound growth, or guarantee completion during process shutdown."),
        wrong("Add a done callback that logs exceptions so failed audit publications become visible without delaying the request.", "Logging improves visibility but does not meet the requirement that delivery succeeds or is durably recorded for retry."),
        wrong("Wrap create_task in shield so request cancellation cannot interrupt publication while the account update is being saved.", "shield alone still leaves no owner awaiting completion, and process termination can end the task regardless of request cancellation." )
      ],
      correctIndex: 1,
      explanation: "The created task outlives the structured request flow, has no awaited result, and can be cancelled or fail without recovery.",
      principle: "Concurrent work needs an owner responsible for completion, failure, cancellation, and backpressure. Use structured concurrency for in-process work or a durable queue when the obligation must survive the request and process lifetime.",
      correctedCode: "async def update_account(account):\n    async with repository.transaction():\n        await repository.save(account)\n        await audit_outbox.record(account.id)\n    return account"
    },
    {
      id: "concurrency-lock-order",
      title: "Two transfer paths acquire locks differently",
      context: "Transfers can run concurrently in either direction between two distinct accounts.",
      code: "def transfer(source, target, amount):\n    with source.lock:\n        with target.lock:\n            source.debit(amount)\n            target.credit(amount)",
      question: "What deadlock scenario should the review identify?",
      hint: "Run A-to-B and B-to-A at the same time.",
      answer: "Opposite transfers can each hold one lock while waiting for the other. Acquire account locks in one global order, such as sorted account ID.",
      distractors: [
        wrong("Use reentrant locks for both accounts so a transfer can safely acquire the same account lock more than once.", "Reentrancy helps one thread reacquire its own lock; it does not resolve two threads holding different locks in opposite order."),
        wrong("Add a short timeout to the target lock and retry the whole transfer immediately whenever acquisition fails.", "Timeout can break a wait but immediate retries may livelock, and partial state plus retry policy still requires careful handling."),
        wrong("Acquire target before source because crediting the destination is the business outcome that should receive synchronization priority.", "Reversing the order for every call preserves the A-to-B versus B-to-A inversion; the order must be based on stable identity." )
      ],
      correctIndex: 3,
      explanation: "A-to-B holds A then waits for B while B-to-A holds B then waits for A, creating a circular wait.",
      principle: "When operations require multiple locks, define and enforce one global acquisition order based on stable identities. Business-role order such as source then target can invert across calls and create circular waits.",
      correctedCode: "def transfer(source, target, amount):\n    first, second = sorted((source, target), key=lambda account: account.id)\n    with first.lock:\n        with second.lock:\n            source.debit(amount)\n            target.credit(amount)"
    },
    {
      id: "concurrency-cancellation",
      title: "Cancellation is converted into another retry",
      context: "The service cancels this long-running coroutine during shutdown and expects it to release resources promptly.",
      code: "async def poll_forever():\n    while True:\n        try:\n            await poll_once()\n        except BaseException:\n            await asyncio.sleep(1)",
      question: "Which control-flow bug prevents shutdown?",
      hint: "CancelledError participates in task cancellation rather than ordinary retry policy.",
      answer: "Catching BaseException swallows task cancellation and resumes the loop, so shutdown can hang. Catch only retryable polling errors and let cancellation propagate.",
      distractors: [
        wrong("Check a global shutting_down flag inside the except block so cancellation exits only when the process has begun its formal shutdown sequence.", "Cancellation may occur for deadlines and caller abandonment too; a global flag adds races and still intercepts the task's native control signal."),
        wrong("Increase the sleep during exceptions so a cancelled task consumes less CPU while the event loop waits for it to finish.", "The task still does not finish because cancellation was swallowed; a longer delay only makes shutdown slower."),
        wrong("Catch asyncio.CancelledError separately, log it, and continue the loop so shutdown cannot interrupt an in-flight poll.", "Continuing still consumes the cancellation signal. Cleanup may run, but the task must re-raise cancellation and exit." )
      ],
      correctIndex: 2,
      explanation: "The loop catches all BaseException values, including cancellation, and then performs another wait instead of terminating.",
      principle: "Cancellation is a control signal, not a routine operational failure. Catch only exceptions for which the loop has a defined retry decision, and always allow cancellation to unwind resources and propagate.",
      correctedCode: "async def poll_forever():\n    while True:\n        try:\n            await poll_once()\n        except TransientPollError:\n            await asyncio.sleep(1)"
    },
    {
      id: "concurrency-cpu-event-loop",
      title: "CPU work monopolizes the event loop",
      context: "The async endpoint verifies a large password archive and must keep serving unrelated health and API requests.",
      code: "async def verify_archive(data):\n    digest = hashlib.pbkdf2_hmac(\"sha256\", data, SALT, 5_000_000)\n    return await repository.lookup(digest)",
      question: "What scheduling issue should the review raise?",
      hint: "An async function does not make synchronous CPU work cooperative.",
      answer: "The expensive synchronous hash runs on the event-loop thread and blocks all coroutines. Move CPU-bound work to a bounded worker pool or separate service.",
      distractors: [
        wrong("Insert await asyncio.sleep(0) before hashing so queued requests get one scheduling turn before the CPU-heavy operation begins.", "One initial yield only changes who blocks first; the hash still monopolizes the loop for its entire computation."),
        wrong("Split data into chunks and await between PBKDF calls so each chunk produces an independently verifiable partial digest.", "PBKDF is not safely decomposed into arbitrary independently hashed chunks without changing its cryptographic semantics."),
        wrong("Declare the digest expression in a nested async function so Python schedules the calculation separately from the request coroutine.", "Calling an async function still runs synchronous code on the same event loop until its first await; nesting does not create parallel execution." )
      ],
      correctIndex: 0,
      explanation: "Coroutine syntax provides cooperative scheduling only at await points. The long synchronous hashing call contains none.",
      principle: "Classify work inside async paths as waiting or computation. Nontrivial CPU work must leave the event-loop thread through a bounded executor or dedicated service so cooperative scheduling remains responsive.",
      correctedCode: "async def verify_archive(data):\n    loop = asyncio.get_running_loop()\n    digest = await loop.run_in_executor(\n        cpu_pool, hashlib.pbkdf2_hmac, \"sha256\", data, SALT, 5_000_000\n    )\n    return await repository.lookup(digest)"
    },
    {
      id: "concurrency-thread-client",
      title: "One mutable session shared by threads",
      context: "LegacyClient stores request headers and response state on the client instance and is documented as not thread-safe.",
      code: "client = LegacyClient()\n\ndef fetch_all(urls):\n    with ThreadPoolExecutor(max_workers=8) as pool:\n        return list(pool.map(client.fetch, urls))",
      question: "Which shared-state issue matters most?",
      hint: "All workers invoke methods on the same mutable client instance.",
      answer: "The documented non-thread-safe client is shared by eight workers. Give each worker an isolated client instance.",
      distractors: [
        wrong("Increase max_workers to match the URL count so each fetch begins immediately and spends less time sharing the client.", "More simultaneous calls increase contention and the probability of corrupting the same mutable session state."),
        wrong("Copy the urls list before pool.map so worker iteration cannot observe changes made by the caller during execution.", "Protecting the input collection does not isolate the shared LegacyClient object used by every worker."),
        wrong("Sort urls by hostname so requests using similar headers run near each other and reduce session-state transitions.", "pool.map still executes adjacent inputs concurrently, and grouping cannot make an explicitly non-thread-safe client safe." )
      ],
      correctIndex: 3,
      explanation: "The worker pool shares one client instance whose documented mutable request state cannot be accessed concurrently.",
      principle: "Before parallelizing method calls, identify mutable state owned by the receiver and verify its concurrency contract. Use isolated instances, immutable clients, or a synchronization mechanism designed by the client library.",
      correctedCode: "def fetch(url):\n    client = LegacyClient()\n    return client.fetch(url)\n\ndef fetch_all(urls):\n    with ThreadPoolExecutor(max_workers=8) as pool:\n        return list(pool.map(fetch, urls))"
    },
    {
      id: "concurrency-read-modify-write",
      title: "A lock protects only the read",
      context: "Many threads increment the same in-memory metric and every increment must be retained.",
      code: "def increment(name):\n    with lock:\n        current = counters.get(name, 0)\n    counters[name] = current + 1",
      question: "Why can increments still be lost?",
      hint: "The shared value can change after current is read and before the assignment.",
      answer: "The read is locked but the write is not part of the same critical section, so two threads can store the same incremented value. Lock the complete read-modify-write operation.",
      distractors: [
        wrong("Move the lock around only counters[name] assignment because dictionary writes are the portion that can corrupt internal storage.", "Individual dictionary writes are memory-safe in CPython, but correctness requires the read and derived write to be atomic together."),
        wrong("Declare current global so every thread observes the latest value instead of retaining a function-local snapshot.", "A global current variable introduces another shared race and still does not make the counter update atomic."),
        wrong("Call time.sleep(0) after releasing the lock so waiting threads finish their reads before this thread writes the new value.", "That deliberately lets more threads read the same stale value and makes lost updates more likely." )
      ],
      correctIndex: 1,
      explanation: "Two threads can read the same current value under separate lock acquisitions and then both write current + 1 outside the lock.",
      principle: "A synchronization boundary must cover the entire invariant-preserving transition, not just individual reads or writes. Treat read-modify-write sequences as one critical section or use an atomic primitive.",
      correctedCode: "def increment(name):\n    with lock:\n        counters[name] = counters.get(name, 0) + 1"
    }
  ],
  10: [
    {
      id: "reliability-dual-write",
      title: "The database commits before the event publishes",
      context: "Every confirmed order must eventually trigger one fulfillment transition; event delivery may be retried.",
      code: "def confirm(order):\n    order.status = \"confirmed\"\n    repository.save(order)\n    event_bus.publish(OrderConfirmed(order.id))",
      question: "Which production failure should the review prioritize?",
      hint: "The process can stop after either side effect while the two systems commit independently.",
      answer: "A crash can lose the event, while publish retries can duplicate it. Use a stable-ID outbox event and deduplicate consumption.",
      distractors: [
        wrong("Publish the event before saving the order so fulfillment begins only after the message broker confirms durable delivery.", "That reverses the inconsistency: consumers can observe an event for an order whose database transaction later fails."),
        wrong("Retry event_bus.publish three times inline so short broker outages are unlikely to leave the order without its event.", "Retries reduce probability but cannot cover process death or a long outage after the database commit, and they extend request latency."),
        wrong("Wrap both calls in the repository database transaction so an event-bus exception automatically rolls back the broker publish.", "A local database transaction cannot roll back a separately committed external message without a distributed transaction protocol." )
      ],
      correctIndex: 0,
      explanation: "The database and broker commit separately. An atomic outbox closes the loss gap, while stable event identity makes retries safe to deduplicate.",
      principle: "Atomically store an outbox event with stable identity when work spans commit domains. Expect at-least-once delivery and make publication or consumption idempotent.",
      correctedCode: "def confirm(order):\n    event = OrderConfirmed(\n        event_id=f\"order:{order.id}:confirmed\",\n        order_id=order.id,\n    )\n    with repository.transaction():\n        order.status = \"confirmed\"\n        repository.save(order)\n        outbox.add(event)\n\ndef fulfill(event):\n    fulfillment.apply_once(\n        operation_id=event.event_id, order_id=event.order_id\n    )"
    },
    {
      id: "reliability-timeout-budget",
      title: "A child timeout consumes the whole request budget",
      context: "The API has a 500 ms deadline and must still leave time for fallback, response serialization, and network delivery.",
      code: "async def recommendation(request):\n    result = await recommender.fetch(request.user_id, timeout=0.5)\n    return build_response(result)",
      question: "What timeout design is unsafe?",
      hint: "The downstream call receives the same duration as the entire caller deadline.",
      answer: "The child can consume the whole deadline. Reserve time for fallback and response work in its timeout.",
      distractors: [
        wrong("Increase the API deadline to one second so the existing 500 ms recommender timeout occupies only half of the total budget.", "Changing the external latency contract may be unacceptable and still hard-codes a child timeout without accounting for elapsed work."),
        wrong("Remove the child timeout and rely on the request framework to cancel every pending operation at the 500 ms deadline.", "That leaves no time to create a controlled fallback or classify the dependency timeout before the caller deadline expires."),
        wrong("Run build_response in a background task after returning result so serialization no longer counts against the request latency budget.", "The response cannot be delivered before it is built, and orphaning work does not remove its required time from the end-to-end path." )
      ],
      correctIndex: 2,
      explanation: "A dependency allowed to use the full external deadline guarantees that any slow success or timeout leaves the caller no completion margin.",
      principle: "Propagate deadlines as shrinking budgets and reserve time for every remaining stage, including fallbacks and response work. Child timeouts should be derived from remaining end-to-end time, not copied from the caller deadline.",
      correctedCode: "async def recommendation(request):\n    remaining = request.deadline.remaining_seconds()\n    response_reserve = 0.1\n    if remaining <= response_reserve:\n        return fallback_recommendation()\n    try:\n        result = await recommender.fetch(\n            request.user_id, timeout=remaining - response_reserve\n        )\n    except (TimeoutError, RecommenderUnavailable):\n        return fallback_recommendation()\n    return build_response(result)"
    },
    {
      id: "reliability-retry-storm",
      title: "Every instance retries in lockstep",
      context: "Thousands of service instances receive the same upstream 503 at the same time.",
      code: "def call_provider():\n    for delay in (1, 2, 4, 8):\n        try:\n            return provider.call()\n        except ProviderUnavailable:\n            time.sleep(delay)\n    raise Unavailable()",
      question: "Which reliability control is missing?",
      hint: "Deterministic delays synchronize a large fleet after a shared failure.",
      answer: "Identical delays synchronize the fleet. Add jitter, a retry budget, and deadline-aware stopping.",
      distractors: [
        wrong("Use constant one-second delays so some instances finish earlier and spread naturally as network response times vary.", "A constant schedule remains highly synchronized and increases retry frequency while the provider is unhealthy."),
        wrong("Double the maximum delay to sixteen seconds so the provider receives a longer quiet period before the final fleet-wide attempt.", "A larger deterministic delay still aligns instances on the same retry boundary and ignores caller deadlines and aggregate retry load."),
        wrong("Retry every exception rather than only ProviderUnavailable so transient network and serialization failures receive the same recovery window.", "Broadening retries can repeat permanent failures and programming defects, increasing load and hiding faults during an outage." )
      ],
      correctIndex: 1,
      explanation: "A shared failure starts identical deterministic timers across the fleet, producing new synchronized traffic spikes at each delay.",
      principle: "Retries are load and need system-level budgets, randomized timing, and deadline awareness. Exponential backoff without jitter can synchronize a fleet and repeatedly overwhelm the dependency it is intended to protect.",
      correctedCode: "def call_provider(deadline):\n    for delay in backoff_with_jitter(base=1, cap=8, budget=3):\n        try:\n            return provider.call()\n        except ProviderUnavailable:\n            if deadline.remaining_seconds() <= delay:\n                break\n            time.sleep(delay)\n    raise Unavailable()"
    },
    {
      id: "reliability-canary-average",
      title: "The canary watches only average latency",
      context: "A new search algorithm may harm a small but important tenant segment while overall traffic remains healthy.",
      code: "if metrics.average_latency_ms < 200:\n    rollout.increase_to(100)",
      question: "What evidence is insufficient for full rollout?",
      hint: "A fleet-wide average can hide tail latency, errors, and segment-specific regressions.",
      answer: "One global average cannot prove canary safety. Gate expansion on error rate, tail latency, saturation, and key tenant or request segments with rollback thresholds.",
      distractors: [
        wrong("Lower the average threshold to 100 ms so a hidden regression must be offset by a much larger improvement before rollout continues.", "A stricter average can still conceal complete failure for a small segment and does not observe errors or resource saturation."),
        wrong("Require the average to remain below threshold for five consecutive minutes so short-lived warmup effects cannot trigger rollback.", "A longer window improves stability but continues to use one aggregate that hides tails and affected subpopulations."),
        wrong("Compare the canary average with the previous release average instead of an absolute threshold so normal daily traffic changes cancel out.", "Relative comparison is useful, but averages alone still miss tail, errors, saturation, and segment-specific impact." )
      ],
      correctIndex: 3,
      explanation: "Averages aggregate away rare slow requests and do not measure failures, resource exhaustion, or harm concentrated in one cohort.",
      principle: "Rollout gates should cover user outcomes and system health across relevant distributions and segments. Define automatic stop and rollback thresholds before exposure grows so evidence, not optimism, drives promotion.",
      correctedCode: "if canary.safe(\n    error_rate_lt=0.01,\n    p99_latency_ms_lt=500,\n    saturation_lt=0.75,\n    segments=(\"large_tenant\", \"interactive\"),\n):\n    rollout.increase_gradually()"
    },
    {
      id: "reliability-flag-removal",
      title: "The rollback path is deleted immediately",
      context: "The new pricing path reached 100% five minutes ago, but invoices settle over twenty-four hours.",
      code: "if flags.new_pricing:\n    price = calculate_v2(order)\nelse:\n    price = calculate_v1(order)\n\n# cleanup in the same release\nprice = calculate_v2(order)",
      question: "Which operational risk should the review block?",
      hint: "Full exposure is not the same as completing the outcome observation window.",
      answer: "Removing v1 immediately destroys fast rollback before invoice outcomes are known. Keep the flag through the full observation window, then remove it deliberately.",
      distractors: [
        wrong("Retain calculate_v1 permanently so operators always have a proven implementation available during future pricing incidents.", "Permanent dead paths accumulate maintenance and security cost; the old path should be removed after a defined safe window, not kept forever."),
        wrong("Delete the feature flag but keep calculate_v1 unused so an emergency patch can restore its call quickly if metrics regress.", "An unused function is not an exercised rollback mechanism and still requires a new deploy during an incident."),
        wrong("Reduce new_pricing to 50% before cleanup so half of invoices continue proving v1 while the code is simplified.", "Deleting the branch makes the flag percentage irrelevant; all requests execute v2 once the old call path is removed." )
      ],
      correctIndex: 2,
      explanation: "The system has reached exposure but has not completed the delayed business-outcome window needed to judge safety.",
      principle: "Do not remove a rollback path until the longest meaningful outcome window has passed and operators agree the change is stable. Feature-flag cleanup is a separate release decision with explicit evidence and ownership.",
      correctedCode: "if flags.new_pricing:\n    price = calculate_v2(order)\nelse:\n    price = calculate_v1(order)\n\n# Remove v1 only after 24h settlement metrics pass the exit criteria."
    },
    {
      id: "reliability-required-field",
      title: "A new required response field breaks old producers",
      context: "Events are produced by independently deployed services and consumers roll forward at different times.",
      code: "class OrderEvent(BaseModel):\n    order_id: str\n    region: str  # newly required",
      question: "What compatibility issue should the review raise?",
      hint: "Some in-flight and newly produced events still use the previous schema.",
      answer: "Requiring region makes upgraded consumers reject old events. Add it as optional, migrate writers, measure old-shape traffic, then tighten the schema.",
      distractors: [
        wrong("Deploy every producer and consumer in one coordinated maintenance window so the required field becomes available everywhere at once.", "Independent systems, retries, and in-flight events make perfect simultaneity unrealistic, and coordination increases release risk."),
        wrong("Catch validation errors and discard events without region because old events cannot be routed correctly under the new model.", "Silent discard loses valid orders and converts a compatibility rollout into data loss without a migration or dead-letter policy."),
        wrong("Infer region from order_id inside the model validator so consumers accept old events without changing the public schema type.", "Inference may be unreliable and couples consumers to an undocumented identifier encoding; compatibility should be explicit." )
      ],
      correctIndex: 0,
      explanation: "Consumers updated before every producer and backlog item include region will reject otherwise valid previous-version events.",
      principle: "Evolve distributed schemas additively across mixed versions. Introduce optional fields, deploy tolerant readers and updated writers, measure old-shape traffic, and enforce new requirements only after compatibility evidence is complete.",
      correctedCode: "class OrderEvent(BaseModel):\n    order_id: str\n    region: str | None = None  # transitional additive field"
    },
    {
      id: "reliability-secret-logging",
      title: "Debug logging exposes bearer tokens",
      context: "Production request logs are searchable by a broad engineering audience and retained for thirty days.",
      code: "def call_api(request):\n    logger.info(\"outbound request %r\", request.headers)\n    return client.send(request)",
      question: "Which operational issue is most severe?",
      hint: "Authorization and cookie headers often contain reusable credentials.",
      answer: "Logging all headers can persist bearer tokens and cookies, turning logs into a credential store. Allowlist safe metadata and redact sensitive values before logging.",
      distractors: [
        wrong("Lower the message to debug level so normal production log searches do not display headers unless an operator enables verbose logging.", "Debug logs may still be enabled, exported, or retained during incidents; log level is not a reliable secret-protection boundary."),
        wrong("Hash every header value so operators can correlate repeated requests without storing the original credential text.", "Stable hashes of low-entropy values can leak information, and most headers do not need value-level correlation at all."),
        wrong("Delete logs after seven days instead of thirty so any exposed token is likely to expire before most engineers can access it.", "Retention reduction limits duration but still stores active credentials and does not follow least-data logging." )
      ],
      correctIndex: 3,
      explanation: "Request headers commonly contain authorization tokens, cookies, and identifiers that remain usable after being written to centralized logs.",
      principle: "Logs should contain the minimum structured metadata needed for diagnosis and must exclude secrets by construction. Prefer allowlists over attempting to redact an open-ended collection after sensitive values are present.",
      correctedCode: "def call_api(request):\n    logger.info(\n        \"outbound request\",\n        extra={\"method\": request.method, \"host\": request.url.host},\n    )\n    return client.send(request)"
    },
    {
      id: "reliability-migration-resume",
      title: "A backfill restarts from the beginning",
      context: "Updating hundreds of millions of rows takes hours and the worker may restart or be redeployed.",
      code: "def backfill():\n    for user in repository.all_users():\n        user.normalized_email = normalize(user.email)\n        repository.save(user)",
      question: "What operability property is missing?",
      hint: "Consider a crash after processing ninety percent of the table.",
      answer: "The job has no checkpoint or idempotent resume boundary, so restarts repeat the entire scan. Process stable batches and persist progress after each successful batch.",
      distractors: [
        wrong("Run the backfill on a larger instance so it finishes before normal deployment and restart windows are likely to interrupt it.", "More capacity reduces duration but does not provide safe recovery from crashes, rate limits, or unexpected operational pauses."),
        wrong("Catch every per-user exception and continue so one malformed record cannot force the whole scan to restart.", "Skipping failures without durable accounting loses required updates and still provides no resume point after process termination."),
        wrong("Commit all user updates in one database transaction so a worker restart rolls back the entire backfill to a known clean state.", "A transaction spanning hundreds of millions of writes holds resources, creates huge rollback cost, and guarantees complete rework after failure." )
      ],
      correctIndex: 1,
      explanation: "The only position is implicit in a live full-table iterator. Process termination loses that position and restarts all work.",
      principle: "Long-running migrations should be idempotent, bounded, observable, and resumable from durable checkpoints. Design pause, retry, partial failure, and rollback behavior before running against production-scale data.",
      correctedCode: "def backfill(checkpoint_store):\n    cursor = checkpoint_store.load()\n    while batch := repository.users_after(cursor, limit=1_000):\n        for user in batch:\n            user.normalized_email = normalize(user.email)\n        repository.save_batch(batch)  # idempotent if this batch is replayed\n        cursor = batch[-1].id\n        checkpoint_store.save(cursor)"
    }
  ]
};
