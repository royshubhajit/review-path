const wrong = (text, feedback) => ({ text, feedback });

export const QUESTION_EXPANSION_CORE = {
  4: [
    {
      id: "functions-class-level-flags",
      title: "Feature flags shared by every tenant object",
      context: "Each TenantFlags instance represents one tenant, and enabling a preview for one tenant must not affect another.",
      code: "class TenantFlags:\n    enabled = set()\n\n    def enable(self, flag):\n        self.enabled.add(flag)",
      question: "Which state-ownership issue should block this review?",
      hint: "Ask where enabled is allocated and which instances resolve that attribute.",
      answer: "enabled is one set shared by every instance, so flags can leak across tenants. Allocate a fresh set on self in __init__ only.",
      distractors: [
        wrong("Keep the class-level set but prefix every flag with the tenant ID so entries remain logically separated inside one collection.", "Namespacing reduces direct collisions but preserves shared mutable security state, unbounded retention, and accidental reads without the prefix."),
        wrong("Copy enabled in the enable method immediately before adding the new flag so that only writes receive an instance-owned collection.", "Copying on the first write can work only with a carefully enforced copy-on-write contract; reads before a write still expose another tenant's flags."),
        wrong("Protect enabled.add with a class-level lock so two tenant requests cannot modify the shared set at exactly the same moment.", "A lock prevents simultaneous mutation but does not provide tenant isolation; sequential requests still observe the same shared flags.")
      ],
      correctIndex: 0,
      explanation: "Attribute lookup falls back to the class, so every instance initially mutates the same set. One tenant can therefore inherit another tenant's rollout state.",
      principle: "Mutable state should live at the narrowest scope that owns its lifecycle and authorization boundary. Class attributes are shared by every instance, so instance-specific collections must be allocated during initialization and verified with two independently configured objects.",
      correctedCode: "class TenantFlags:\n    def __init__(self):\n        self.enabled = set()\n\n    def enable(self, flag):\n        self.enabled.add(flag)"
    },
    {
      id: "functions-validate-before-mutation",
      title: "Validation arrives after caller data changes",
      context: "The checkout service may retry a rejected request with the same LineItem objects supplied to this helper.",
      code: "def apply_discount(items, percent):\n    for item in items:\n        item.price *= 1 - percent\n        if item.price < 0:\n            raise ValueError(\"negative price\")\n    return items",
      question: "What is the primary review concern?",
      hint: "Trace the caller-owned objects when percent is invalid and the loop raises.",
      answer: "The function changes caller items before validating percent, leaving partial state on failure. Validate before the loop.",
      distractors: [
        wrong("Round every item price after multiplication so floating-point residue cannot make a small valid discount appear negative.", "Rounding may be a separate money requirement, but it does not stop invalid input from mutating some or all caller-owned items before failure."),
        wrong("Catch ValueError inside the loop and continue with the remaining items so one invalid price cannot reject the whole checkout.", "Continuing would turn an invalid order into a partially discounted success and make the customer-visible total even less coherent."),
        wrong("Sort items by price before the loop so any item likely to become negative is rejected before more expensive lines are changed.", "Reordering merely changes which caller objects are corrupted first; it does not establish an all-or-nothing validation boundary.")
      ],
      correctIndex: 1,
      explanation: "An out-of-range percentage changes objects before raising, so a retry can discount already modified lines again. Validation should precede the state transition.",
      principle: "Validate all request-wide preconditions before mutating caller-owned or durable state. If an operation promises all-or-nothing behavior, structure it as validation followed by mutation and test that every rejection leaves the original objects unchanged.",
      correctedCode: "def apply_discount(items, percent):\n    if not 0 <= percent <= 1:\n        raise ValueError(\"percent must be between 0 and 1\")\n    for item in items:\n        item.price *= 1 - percent\n    return items"
    },
    {
      id: "functions-cached-property-stale",
      title: "A cached invoice total never changes",
      context: "Invoices remain editable until submission, and the UI reads total after every newly added line.",
      code: "class Invoice:\n    def __init__(self):\n        self.lines = []\n\n    @cached_property\n    def total(self):\n        return sum(line.amount for line in self.lines)\n\n    def add_line(self, line):\n        self.lines.append(line)",
      question: "Which correctness risk matters most?",
      hint: "What value does cached_property return after the first read and a later add_line?",
      answer: "cached_property keeps the first total after lines change. Remove the cache or invalidate total on every invoice mutation path.",
      distractors: [
        wrong("Replace the lines list with a tuple after each append so callers cannot mutate invoice contents outside the class methods.", "A tuple may improve encapsulation, but the cached total remains in the instance dictionary and still does not change after add_line."),
        wrong("Round the sum to the invoice currency precision before caching so repeated total reads always display a stable amount.", "Stable rounding does not make the cached amount current; newly added lines remain absent from every later total read."),
        wrong("Move cached_property below add_line in the class definition so Python encounters the mutation method before creating the descriptor.", "Method order in the class body does not change cached_property invalidation or the lifetime of the stored total value.")
      ],
      correctIndex: 2,
      explanation: "cached_property writes the first total into the instance. Mutating lines does not automatically clear that value, so customers can see or submit an undercounted invoice.",
      principle: "Derived values are correct only while every dependency remains unchanged. Cache mutable-object computations only with an explicit invalidation strategy on every mutation path, and verify read-mutate-read sequences rather than testing the initial calculation alone.",
      correctedCode: "class Invoice:\n    def __init__(self):\n        self.lines = []\n\n    @property\n    def total(self):\n        return sum(line.amount for line in self.lines)\n\n    def add_line(self, line):\n        self.lines.append(line)"
    },
    {
      id: "functions-contextvar-mutable-default",
      title: "Request tags leak through a ContextVar default",
      context: "Concurrent requests attach tenant and trace tags to logs, and requests without tags should start with an empty mapping.",
      code: "request_tags = ContextVar(\"request_tags\", default={})\n\ndef add_tag(name, value):\n    tags = request_tags.get()\n    tags[name] = value",
      question: "What hidden sharing should the reviewer identify?",
      hint: "Context isolation applies to assigned values; inspect the one mutable default object.",
      answer: "The default dictionary itself is shared and mutated without calling set, so tags can cross request contexts. Set a fresh mapping per request and use copy-on-write updates.",
      distractors: [
        wrong("Change the default to an OrderedDict so tag iteration remains deterministic when concurrent requests add keys in different orders.", "Ordering does not create contextual ownership; every request can still mutate and observe the same default mapping object."),
        wrong("Add a lock around the dictionary assignment so two coroutines cannot update request_tags during the same event-loop turn.", "Serialization cannot isolate contexts. Requests would still read tags written by earlier requests into the shared default."),
        wrong("Call request_tags.get({}) with a new fallback on each update so missing contextual values always receive an empty dictionary.", "ContextVar.get uses its configured default once no contextual value exists; a fallback argument alone is still mutated without binding it to the context.")
      ],
      correctIndex: 3,
      explanation: "ContextVar separates values bound with set, not mutations to one shared default object. Log metadata can therefore carry another tenant's identifiers.",
      principle: "Context-local containers still need value semantics: bind a fresh value at request entry and replace rather than mutate it during updates. Always reset the token at request exit and exercise interleaved contexts to prove metadata and identity cannot cross boundaries.",
      correctedCode: "request_tags = ContextVar(\"request_tags\", default=None)\n\ndef begin_request():\n    return request_tags.set({})\n\ndef add_tag(name, value):\n    tags = request_tags.get() or {}\n    request_tags.set({**tags, name: value})"
    },
    {
      id: "functions-loop-rebinding",
      title: "Replacing a loop variable changes no records",
      context: "User is an immutable dataclass, and this helper promises to return the supplied collection with every user activated.",
      code: "def activate(users):\n    for user in users:\n        user = replace(user, active=True)\n    return users",
      question: "Why does the function report success without activating users?",
      hint: "Assignment changes the local loop name, not the element stored in the list.",
      answer: "Rebinding user does not replace a list element. Return a new list containing one activated replacement for each source user.",
      distractors: [
        wrong("Call users.copy before the loop so replacing user cannot accidentally mutate the caller's list while activation is running.", "A shallow list copy still contains the old records, and rebinding the loop variable updates neither the original nor the copy."),
        wrong("Declare user as nonlocal inside activate so each assignment reaches the user variable owned by the caller's surrounding scope.", "There is no enclosing user binding to update, and nonlocal would not replace elements stored inside the users collection."),
        wrong("Use enumerate only to verify every user is visited, while preserving the current assignment and returned users collection.", "Enumeration changes traversal metadata but not assignment semantics; the list elements would still remain inactive.")
      ],
      correctIndex: 0,
      explanation: "replace creates a new immutable object, but assigning it to the loop target does not write into the source list. The returned collection is unchanged.",
      principle: "Distinguish rebinding a local name from mutating or replacing an element in an owned collection. For immutable records, prefer an explicit transformation that returns a new collection, and assert both the new values and the unchanged input contract.",
      correctedCode: "def activate(users):\n    return [replace(user, active=True) for user in users]"
    },
    {
      id: "functions-cache-invalidation",
      title: "A quota update leaves the old value cached",
      context: "Support raises an account quota and customers expect the new limit to apply to the next request.",
      code: "quota_cache = {}\n\ndef get_quota(account_id):\n    if account_id not in quota_cache:\n        quota_cache[account_id] = repo.get_quota(account_id)\n    return quota_cache[account_id]\n\ndef set_quota(account_id, value):\n    repo.set_quota(account_id, value)",
      question: "What lifecycle contract is missing?",
      hint: "Follow a successful get, then set, then another get in the same process.",
      answer: "The successful write leaves a stale cache entry. Evict account_id only after repo.set_quota completes.",
      distractors: [
        wrong("Clear quota_cache before calling repo.set_quota so no reader can observe the previous quota while the write is in progress.", "Evicting before the write creates a race that can reload the old durable value and cache it again if the write is slow or fails."),
        wrong("Store every updated value in quota_cache before persistence so the next local request immediately observes support's intent.", "A failed durable write would leave this process serving a quota that authoritative storage never accepted, creating split-brain behavior."),
        wrong("Add a one-hour TTL to cached quotas so all successful changes become visible eventually without coordinating the write path.", "A TTL only bounds staleness and still violates the stated next-request contract; an hour of incorrect enforcement can harm customers.")
      ],
      correctIndex: 1,
      explanation: "The cache has no coherence path from the writer. A process that previously read the quota can enforce the old value until restart.",
      principle: "Every cache needs an explicit consistency contract covering writes, invalidation order, and failures. When read-after-write behavior matters, update or evict only after authoritative persistence succeeds and verify the get-set-get sequence across relevant processes.",
      correctedCode: "def set_quota(account_id, value):\n    repo.set_quota(account_id, value)\n    quota_cache.pop(account_id, None)"
    },
    {
      id: "functions-process-local-dedup",
      title: "Deduplication disappears when the worker restarts",
      context: "The queue provides at-least-once delivery, workers restart during deploys, and charge is not inherently idempotent.",
      code: "processed = set()\n\ndef handle(event):\n    if event.id in processed:\n        return\n    charge(event)\n    processed.add(event.id)",
      question: "Which state-scope mismatch has customer impact?",
      hint: "Compare the lifetime of queue redelivery with the lifetime of one Python process.",
      answer: "The in-memory set is lost on restart and is updated after the charge, so duplicates can charge again. Claim a durable idempotency key atomically before the effect.",
      distractors: [
        wrong("Add event.id to processed before calling charge so a retry in the same worker always sees the identifier immediately.", "That avoids one local window but loses the charge when the process fails after marking and before completing the external effect."),
        wrong("Persist the processed set to a file during graceful shutdown and reload it when each replacement worker starts.", "Crashes skip graceful persistence, multiple workers diverge, and a local file cannot provide an atomic claim around the shared effect."),
        wrong("Increase queue visibility timeout beyond the longest charge call so the broker cannot redeliver an event during normal processing.", "Visibility tuning reduces overlap but cannot prevent redelivery after a crash, lost acknowledgement, or timeout ambiguity.")
      ],
      correctIndex: 2,
      explanation: "Process memory cannot enforce an at-least-once invariant across crashes or replicas. The post-effect add also leaves a failure window for duplicate money movement.",
      principle: "State must live at least as long and be shared as broadly as the invariant it protects. Idempotency for durable, multi-worker side effects requires a durable atomic claim or provider key, plus tests for crashes before and after the effect.",
      correctedCode: "def handle(event):\n    if not idempotency_store.claim(event.id):\n        return\n    charge(event, idempotency_key=event.id)"
    },
    {
      id: "functions-lazy-snapshot",
      title: "A result changes after the function returns",
      context: "The audit caller expects active_names to describe user state at the instant the audit record is created.",
      code: "def active_names(users):\n    return (user.name for user in users if user.active)\n\nnames = active_names(users)\nusers[0].active = False\nwrite_audit(list(names))",
      question: "What temporal behavior violates the contract?",
      hint: "Determine when the generator body reads user.active and user.name.",
      answer: "Lazy evaluation reads later state, changing the audit snapshot. Return an immutable tuple from active_names at call time.",
      distractors: [
        wrong("Copy the generator with iter(names) before mutating users so audit consumption has an independent iterator position.", "iter on a generator returns the same lazy iterator; it neither copies source values nor evaluates the predicates earlier."),
        wrong("Move list around users at the call site so the generator traverses a separate list object after the original user collection changes.", "A shallow list copy retains the same mutable User objects, so changing active still changes what lazy evaluation observes."),
        wrong("Sort names immediately before write_audit so audit records remain deterministic even when user iteration order later changes.", "Sorting at consumption time still evaluates the generator after the mutation and cannot recover the earlier active-user snapshot.")
      ],
      correctIndex: 3,
      explanation: "Generator expressions defer both iteration and predicate evaluation. The audit result reflects later mutable state instead of the documented call-time snapshot.",
      principle: "An API must state whether it returns a live lazy view or a point-in-time value. When correctness or auditability depends on call-time state, materialize an immutable snapshot within the owning function and test mutation after return.",
      correctedCode: "def active_names(users):\n    return tuple(user.name for user in users if user.active)\n\nnames = active_names(users)\nusers[0].active = False\nwrite_audit(names)"
    }
  ],
  5: [
    {
      id: "errors-wide-keyerror-scope",
      title: "A rendering defect looks like missing configuration",
      context: "Missing currency configuration should produce one setup error, while receipt-rendering defects should alert engineering.",
      code: "def receipt(order, config):\n    try:\n        currency = config[order.region]\n        return render_receipt(order, currency)\n    except KeyError:\n        raise ConfigurationMissing(order.region)",
      question: "Why is this exception boundary unsafe?",
      hint: "KeyError can originate after the configuration lookup has already succeeded.",
      answer: "The try block also catches rendering KeyError defects as missing configuration. Catch only around the config lookup.",
      distractors: [
        wrong("Replace the lookup with config.get so all absent regions return None and render_receipt can decide which fallback currency to use.", "This defers a required configuration failure into rendering and still does not distinguish internal KeyError defects from expected absence."),
        wrong("Catch Exception instead of KeyError so every receipt failure is translated into one stable domain error for API callers.", "A broader catch would misclassify even more programmer and infrastructure failures, delaying detection and sending operators to the wrong cause."),
        wrong("Log the traceback in the current except block before raising ConfigurationMissing so engineers can diagnose any rendering bug later.", "Logging retains evidence but customers and retry policy still receive the wrong semantic error, and expected missing configuration becomes noisy.")
      ],
      correctIndex: 2,
      explanation: "The handler covers both the expected dictionary access and arbitrary rendering logic. A template bug can become an actionable but false configuration incident.",
      principle: "Keep try blocks as narrow as the operation whose expected failure you can translate accurately. Exception type alone is insufficient when later code can raise the same type for a different reason, so test both the intended absence and an internal defect.",
      correctedCode: "def receipt(order, config):\n    try:\n        currency = config[order.region]\n    except KeyError as error:\n        raise ConfigurationMissing(order.region) from error\n    return render_receipt(order, currency)"
    },
    {
      id: "errors-exit-suppression",
      title: "The context manager approves failed payments",
      context: "Payment exceptions must propagate so the order remains unpaid and the queue retries according to policy.",
      code: "class PaymentAttempt:\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        metrics.increment(\"payment_attempts\")\n        return True\n\ndef pay(order):\n    with PaymentAttempt():\n        gateway.charge(order)\n    order.mark_paid()",
      question: "Which control-flow behavior should block release?",
      hint: "A truthy __exit__ return value tells Python something about an active exception.",
      answer: "Returning True suppresses charge failures, so mark_paid still runs. Record the metric but return False to propagate the exception.",
      distractors: [
        wrong("Move order.mark_paid inside the with block so it executes before __exit__ decides whether the payment exception should be suppressed.", "A charge failure skips the next line, but any later mark_paid failure would also be suppressed and the context manager still hides errors."),
        wrong("Catch gateway exceptions inside __exit__ and raise PaymentFailed so callers always receive one domain-specific payment type.", "__exit__ receives exception objects rather than catching new gateway calls; translation could work, but blindly replacing every failure would misclassify bugs."),
        wrong("Return exc_type is not None so successful payments leave normally while failed payments are explicitly acknowledged by the manager.", "That expression is true exactly on failure and therefore deliberately suppresses the exception, preserving the false-paid behavior.")
      ],
      correctIndex: 3,
      explanation: "A true __exit__ return tells Python the exception was handled. Execution resumes after with and marks an order paid even though the gateway raised.",
      principle: "Context-manager exit methods participate in exception control flow, not just cleanup. Return a truthy value only for failures the manager fully handles, and verify both propagation and absence of downstream state changes when protected work fails.",
      correctedCode: "class PaymentAttempt:\n    def __enter__(self):\n        return self\n\n    def __exit__(self, exc_type, exc, tb):\n        metrics.increment(\"payment_attempts\")\n        return False"
    },
    {
      id: "errors-ack-in-finally",
      title: "Failed queue work is acknowledged",
      context: "The broker redelivers only unacknowledged messages, and transient database failures must remain retryable.",
      code: "def consume(message):\n    try:\n        update_customer(message)\n    finally:\n        broker.ack(message)",
      question: "What is the highest-impact failure mode?",
      hint: "finally runs after both success and exception paths.",
      answer: "A failure is still acknowledged, permanently losing retryable work. Acknowledge only after update_customer commits successfully.",
      distractors: [
        wrong("Move ack before update_customer so redelivery cannot race with a long database transaction and apply the update twice.", "Acknowledging first creates an even larger loss window: a crash or database failure leaves no message available for recovery."),
        wrong("Keep ack in finally but publish a replacement message from an except block whenever update_customer raises.", "Republishing and acknowledging are a fragile non-atomic dual write; a crash between them can lose work or create duplicates."),
        wrong("Catch every database exception and log the customer ID before finally acknowledges, making the loss visible to operators in production.", "Observability does not preserve the work item, and manual recovery is not an adequate substitute for the broker's retry contract.")
      ],
      correctIndex: 0,
      explanation: "finally acknowledges on the exceptional path. Once the broker removes the message, a transient failure becomes permanent customer-state loss.",
      principle: "Acknowledge at-least-once work only after its required effects reach the defined durable completion point. Design the effect to be idempotent and inject failures before commit, after commit, and before acknowledgement to verify recovery behavior.",
      correctedCode: "def consume(message):\n    update_customer(message)\n    broker.ack(message)"
    },
    {
      id: "errors-retry-fallthrough",
      title: "Retry exhaustion becomes a successful None",
      context: "Callers expect an Account on success and use an exception to trigger the service-unavailable response.",
      code: "def load_account(account_id):\n    for attempt in range(3):\n        try:\n            return provider.load(account_id)\n        except ProviderTimeout:\n            sleep(2 ** attempt)",
      question: "What terminal behavior is missing?",
      hint: "Trace the return value after the third timeout finishes its except block.",
      answer: "After the final timeout the loop falls through and returns None as apparent success. Re-raise on the last attempt and avoid sleeping when no retry remains.",
      distractors: [
        wrong("Return None explicitly after the loop so the empty outcome is documented and type checkers can require callers to handle it.", "The contract reserves normal returns for Account values; changing a service failure into absence still drives false not-found behavior."),
        wrong("Increase the loop to four attempts so one additional provider call can recover before Python reaches the implicit return.", "More attempts only postpone the same false-success path and add load; terminal failure semantics remain undefined."),
        wrong("Move sleep before provider.load so every attempt, including the first, receives backoff and exhaustion cannot happen too quickly.", "Pre-call sleeping changes latency but not the fallthrough; three timeouts still produce an implicit None rather than a failure.")
      ],
      correctIndex: 1,
      explanation: "Python returns None when control reaches the end. The caller can mistake an unavailable account service for a valid empty lookup.",
      principle: "Every retry loop needs explicit terminal semantics as well as attempt semantics. Re-raise or translate the final transient failure, skip pointless post-final delays, and test exactly one failure more than the allowed retry count.",
      correctedCode: "def load_account(account_id):\n    for attempt in range(3):\n        try:\n            return provider.load(account_id)\n        except ProviderTimeout:\n            if attempt == 2:\n                raise\n            sleep(2 ** attempt)"
    },
    {
      id: "errors-handler-order",
      title: "A specific rate limit handler is unreachable",
      context: "ProviderRateLimited inherits from ProviderError and should schedule delayed retry rather than fail the request immediately.",
      code: "try:\n    provider.send(payload)\nexcept ProviderError as error:\n    raise DeliveryFailed() from error\nexcept ProviderRateLimited as error:\n    schedule_retry(error.retry_after)",
      question: "Which classification bug does the handler order create?",
      hint: "Python chooses the first matching except clause, including matches through inheritance.",
      answer: "The base handler catches rate limits first, so retry is unreachable. Put ProviderRateLimited before ProviderError.",
      distractors: [
        wrong("Combine both exception types in one tuple and inspect retry_after only when that attribute is present on the caught object.", "Attribute probing weakens the explicit classification and can confuse unrelated provider errors that happen to expose similar fields."),
        wrong("Remove the base handler so every provider error not caused by rate limiting propagates directly out of the service boundary.", "That makes the rate-limit clause reachable but discards the required stable DeliveryFailed translation for other provider failures."),
        wrong("Nest the rate-limit handler inside the ProviderError except block and raise DeliveryFailed from it after scheduling the retry.", "Raising terminal failure after scheduling can produce competing recovery paths and still reports the request as permanently failed.")
      ],
      correctIndex: 2,
      explanation: "Exception matching is top-down. Because the rate-limit subtype satisfies the first base-class clause, the later recovery policy is dead code.",
      principle: "Order exception handlers from the most specific recoverable cases to broader boundary translations. Review the inheritance tree alongside the clauses, and test each operational category so a base class cannot silently shadow a distinct retry or response policy.",
      correctedCode: "try:\n    provider.send(payload)\nexcept ProviderRateLimited as error:\n    schedule_retry(error.retry_after)\nexcept ProviderError as error:\n    raise DeliveryFailed() from error"
    },
    {
      id: "errors-string-classification",
      title: "Retry policy depends on exception wording",
      context: "The provider changes message text across SDK versions and locales, while only transport timeouts are safe to retry.",
      code: "def fetch():\n    try:\n        return provider.fetch()\n    except ProviderError as error:\n        if \"timeout\" in str(error).lower():\n            return retry_later()\n        raise",
      question: "What makes this failure classification brittle?",
      hint: "Compare machine-readable exception types or codes with human-readable text.",
      answer: "Message text is unstable, so timeout policy can invert after an SDK change. Use documented exception types or reason codes.",
      distractors: [
        wrong("Expand the search to timeout, timed out, and deadline so the current classifier reliably recognizes more provider message variants.", "A larger phrase list remains coupled to wording, localization, and nested messages, and it still has unbounded false positives."),
        wrong("Use a regular expression with word boundaries so an error containing timeout_configuration is not mistaken for a timeout.", "More precise text parsing cannot turn a human message into a stable protocol and will still drift when the SDK wording changes."),
        wrong("Log every unrecognized ProviderError and return retry_later anyway so customers are protected from new message formats.", "Retrying unknown or permanent failures can amplify load and repeat unsafe operations; unknown categories should remain visible.")
      ],
      correctIndex: 3,
      explanation: "Human-readable messages are unstable and ambiguous. A harmless SDK wording change can invert retry policy without any type or API change.",
      principle: "Recovery policy should depend on documented, machine-readable failure semantics such as exception subclasses, status codes, or structured reason codes. Treat unknown categories conservatively, preserve evidence, and contract-test SDK upgrades against each supported classification.",
      correctedCode: "def fetch():\n    try:\n        return provider.fetch()\n    except ProviderTimeout:\n        return retry_later()\n    except ProviderError:\n        raise"
    },
    {
      id: "errors-public-detail-leak",
      title: "Internal exception details reach the customer",
      context: "This API is internet-facing, while full database diagnostics already belong in access-controlled logs and traces.",
      code: "def create_order(request):\n    try:\n        return service.create(request.json)\n    except Exception as error:\n        return {\"status\": 500, \"error\": str(error)}",
      question: "Which boundary failure has the greatest production risk?",
      hint: "Consider SQL fragments, hostnames, identifiers, and credentials embedded in exception messages.",
      answer: "str(error) can leak internals or secrets through the API. Log details with a correlation ID and return a generic error.",
      distractors: [
        wrong("Truncate the exception string to 120 characters so stack details cannot make the HTTP response excessively large.", "Sensitive tokens, table names, and customer identifiers can appear near the start, so length is not a confidentiality boundary."),
        wrong("Return the exception class name beside its message so support can classify incidents from customer screenshots more quickly.", "The added type reveals more implementation detail while still exposing uncontrolled messages and coupling clients to internal failures."),
        wrong("Include raw details only when the request carries an administrator role because administrators are trusted to diagnose production issues.", "Application administrators may be customers and should not gain database or infrastructure secrets; diagnostics belong in controlled telemetry.")
      ],
      correctIndex: 0,
      explanation: "Exception messages can contain queries, paths, endpoints, identifiers, and tokens. Echoing them creates a data leak and a client-visible schema that changes with dependencies.",
      principle: "Separate operator diagnostics from customer error responses at every trust boundary. Record detailed exceptions in access-controlled telemetry with a correlation identifier, return a stable sanitized error, and test that representative secrets never appear in responses.",
      correctedCode: "def create_order(request):\n    try:\n        return service.create(request.json)\n    except Exception:\n        incident_id = uuid4().hex\n        logger.exception(\"create_order failed\", extra={\"incident_id\": incident_id})\n        return {\"status\": 500, \"error\": \"internal_error\", \"incident_id\": incident_id}"
    },
    {
      id: "errors-integrity-cause",
      title: "Every integrity failure becomes already exists",
      context: "Only a duplicate request_key means the operation was previously created; other constraints indicate defects or corrupt input.",
      code: "def create_operation(operation):\n    try:\n        repository.insert(operation)\n    except IntegrityError as error:\n        raise OperationAlreadyExists(operation.request_key) from error",
      question: "What semantic check is missing from this translation?",
      hint: "One database exception type can represent several named constraints.",
      answer: "IntegrityError also covers foreign-key, null, and other uniqueness failures. Translate only the named request-key constraint and re-raise everything else.",
      distractors: [
        wrong("Catch DatabaseError instead so every persistence failure exposes the same OperationAlreadyExists contract to callers.", "The broader type would convert outages and programming defects into false duplicates, hiding incidents and preventing appropriate retries."),
        wrong("Query by request_key before insert and return the existing operation, eliminating the need to inspect IntegrityError details.", "A pre-check races with concurrent inserts; the unique constraint must remain the atomic decision and its violation still needs identification."),
        wrong("Remove exception chaining so database constraint names cannot leak through the public OperationAlreadyExists traceback.", "Public serialization should be sanitized separately; deleting the cause harms internal diagnosis and does not correct misclassification.")
      ],
      correctIndex: 1,
      explanation: "IntegrityError is a family of failures. Treating all members as idempotent duplicates can conceal broken references or missing required data as normal client behavior.",
      principle: "Translate storage errors only when the exact violated invariant maps to the domain outcome. Inspect stable constraint metadata, preserve unexpected failures for operators, and test the intended unique conflict separately from every neighboring integrity violation.",
      correctedCode: "def create_operation(operation):\n    try:\n        repository.insert(operation)\n    except IntegrityError as error:\n        if error.constraint_name == \"uq_operation_request_key\":\n            raise OperationAlreadyExists(operation.request_key) from error\n        raise"
    }
  ],
  6: [
    {
      id: "tests-unawaited-coroutine",
      title: "The async test never runs the operation",
      context: "charge_customer is async and should return a provider receipt for a valid test card.",
      code: "@pytest.mark.asyncio\nasync def test_charge_returns_receipt():\n    receipt = charge_customer(valid_card)\n    assert receipt is not None",
      question: "Why can this test pass without proving the charge path?",
      hint: "Calling an async function creates a coroutine; determine what starts its body.",
      answer: "The coroutine never runs; its object is non-None. Await charge_customer and assert the returned receipt.",
      distractors: [
        wrong("Wrap receipt in bool explicitly so the assertion documents that any completed provider receipt may be accepted.", "A coroutine object is already truthy before completion, so an explicit Boolean conversion still never runs the payment code."),
        wrong("Assert inspect.isawaitable(receipt) first so the test verifies the service preserves its asynchronous API contract.", "That proves only the object shape and still provides no evidence that charging executes or produces the promised receipt."),
        wrong("Force garbage collection before the assertion so Python has an opportunity to complete or finalize the pending coroutine.", "Garbage collection does not await a coroutine; it can only discard it and emit a warning that the body never ran.")
      ],
      correctIndex: 1,
      explanation: "An async function begins only when its coroutine is awaited or scheduled. The non-None assertion passes on the coroutine object itself.",
      principle: "A test must drive asynchronous work to completion before asserting its outcome. Await the public operation, surface task exceptions, and enable warnings-as-errors so unawaited coroutines cannot masquerade as passing coverage.",
      correctedCode: "@pytest.mark.asyncio\nasync def test_charge_returns_receipt():\n    receipt = await charge_customer(valid_card)\n    assert receipt.provider_id == \"receipt-1\""
    },
    {
      id: "tests-circular-oracle",
      title: "Expected tax uses the production calculator",
      context: "The test should detect an incorrect regional tax rate or rounding rule in invoice_total.",
      code: "def test_invoice_total():\n    invoice = invoice_for(region=\"CA\", subtotal=Decimal(\"100.00\"))\n    expected = invoice.subtotal + calculate_tax(invoice)\n    assert invoice_total(invoice) == expected",
      question: "What makes this oracle too weak?",
      hint: "Ask whether the expected side can repeat the same defect as the implementation.",
      answer: "The expected value repeats tax logic, so one defect passes both sides. Assert an independently reviewed business amount.",
      distractors: [
        wrong("Use pytest.approx around expected so harmless Decimal representation differences do not make the invoice test brittle.", "Approximation further weakens a money contract and does not remove the circular dependency on the production tax calculation."),
        wrong("Call invoice_total twice and compare the results so the test also proves the calculation is deterministic for one invoice.", "Determinism can hold for a consistently wrong formula; two calls provide no independent evidence about the promised amount."),
        wrong("Mock calculate_tax to return its current real output so invoice_total can be isolated without changing expected fixtures.", "Recording the implementation's current output freezes the same answer rather than deriving an oracle from an independent rule." )
      ],
      correctIndex: 2,
      explanation: "Both sides depend on calculate_tax, so the same defect propagates into expected and actual. The assertion proves composition, not the business rule.",
      principle: "Expected results must be independent enough to disagree with a faulty implementation. Use reviewed examples, simple hand calculations, or a separately governed reference model, and include boundary cases where rounding and regional rules diverge.",
      correctedCode: "def test_invoice_total():\n    invoice = invoice_for(region=\"CA\", subtotal=Decimal(\"100.00\"))\n    assert invoice_total(invoice) == Decimal(\"107.25\")"
    },
    {
      id: "tests-mocked-tenant-filter",
      title: "The authorization test bypasses data isolation",
      context: "The production repository must apply tenant_id to its database query; cross-tenant rows are the primary security risk.",
      code: "def test_tenant_sees_own_orders(mocker):\n    repo = mocker.Mock()\n    repo.list_orders.return_value = [order_for(\"tenant-a\")]\n    service = OrderService(repo)\n    assert service.list_orders(\"tenant-a\") == repo.list_orders.return_value",
      question: "Which contract remains completely unproven?",
      hint: "The mock returns a safe row regardless of the query that production would execute.",
      answer: "The repository predicate is bypassed, so a missing tenant filter passes. Test the real query with rows from two tenants.",
      distractors: [
        wrong("Assert repo.list_orders was called once so an accidental duplicate query cannot expose another tenant's order.", "Call count says nothing about the tenant predicate or returned rows; one unscoped query is enough to leak every tenant."),
        wrong("Give the mock a Repository spec so calling a misspelled or nonexistent list method fails during the unit test.", "A spec improves interface fidelity but still returns pre-filtered safe data without exercising the production isolation query."),
        wrong("Replace the order equality assertion with an exact list length so extra cross-tenant records are rejected by the service test.", "The mock is configured to return one safe row, so length remains one even when the real repository query lacks filtering." )
      ],
      correctIndex: 3,
      explanation: "The mock manufactures an already isolated result. It cannot fail when the real query omits tenant_id, which is the security property the test needs to prove.",
      principle: "Test security invariants at the layer that enforces them, using adversarial data that crosses the boundary. Unit mocks can cover service decisions, but tenant isolation needs a real query test containing colliding identifiers or records from multiple tenants.",
      correctedCode: "def test_repository_isolates_tenants(database):\n    database.insert(order_for(\"tenant-a\"))\n    database.insert(order_for(\"tenant-b\"))\n\n    orders = Repository(database).list_orders(tenant_id=\"tenant-a\")\n\n    assert {order.tenant_id for order in orders} == {\"tenant-a\"}"
    },
    {
      id: "tests-money-wide-tolerance",
      title: "A billing test permits a material overcharge",
      context: "The pricing contract rounds to cents, and the test invoice total is exactly 19.99 in customer currency.",
      code: "def test_total():\n    assert calculate_total(invoice) == pytest.approx(19.99, abs=1.00)",
      question: "What does this assertion accidentally accept?",
      hint: "Compute the full interval allowed by the absolute tolerance.",
      answer: "The one-unit tolerance accepts totals from 18.99 through 20.99, including a major billing error. Assert the exact Decimal amount after defined rounding.",
      distractors: [
        wrong("Change abs to rel so the accepted error scales with invoice size and remains proportional for both small and large orders.", "A relative tolerance still permits contractually incorrect cents and grows into larger absolute overcharges on expensive invoices."),
        wrong("Round calculate_total to the nearest whole currency unit before comparing so binary floating-point noise cannot fail CI.", "Whole-unit rounding discards the cent-level customer contract and can conceal even more material billing differences."),
        wrong("Keep the tolerance but add an assertion that calculate_total is positive, preventing refunds or sign defects from passing.", "Positivity excludes only extreme failures; overcharges and undercharges throughout the broad accepted interval still pass." )
      ],
      correctIndex: 0,
      explanation: "Absolute tolerance defines a two-unit-wide acceptance interval. The test certifies values that violate a cent-precise customer promise.",
      principle: "Assertion tolerance must come from the domain contract, not convenience. Represent currency with Decimal or integer minor units, apply the specified rounding boundary, and include a nearby wrong-cent value that the assertion must reject.",
      correctedCode: "def test_total():\n    assert calculate_total(invoice) == Decimal(\"19.99\")"
    },
    {
      id: "tests-retry-idempotency",
      title: "The retry test ignores duplicate side effects",
      context: "A timeout can occur after the gateway accepts a charge, and every retry must carry the same idempotency key.",
      code: "def test_retries_timeout(gateway):\n    gateway.charge.side_effect = [TimeoutError(), Receipt(\"r1\")]\n    assert checkout(order, gateway).id == \"r1\"\n    assert gateway.charge.call_count == 2",
      question: "Which high-value assertion is missing?",
      hint: "Two calls are safe only if the provider can recognize them as one logical operation.",
      answer: "Two attempts may be two charges. Assert both calls carry the same stable checkout idempotency key.",
      distractors: [
        wrong("Assert the second charge call occurs after a longer delay so the provider has enough time to finish the first request.", "Backoff reduces pressure but cannot identify or suppress a first attempt that succeeded before its response timed out."),
        wrong("Assert the returned receipt ID differs from the order ID so provider receipts cannot collide with internal identifiers.", "Identifier namespaces may matter, but they do not prevent two gateway money movements for the same customer operation."),
        wrong("Change the first side effect to a connection error because it proves the request definitely never reached the gateway.", "That removes the ambiguous outcome the test must cover and creates false confidence about post-commit timeout behavior." )
      ],
      correctIndex: 1,
      explanation: "Call count alone treats repeated writes as harmless. Without a stable operation key, the successful retry may be a second customer charge.",
      principle: "Retry tests for side effects must prove operation identity, not merely attempt count and eventual success. Model an ambiguous first outcome, assert a stable idempotency key on every attempt, and verify provider or ledger state contains one effect.",
      correctedCode: "def test_retries_with_one_operation_key(gateway):\n    gateway.charge.side_effect = [TimeoutError(), Receipt(\"r1\")]\n    checkout(order, gateway)\n\n    keys = [call.kwargs[\"idempotency_key\"] for call in gateway.charge.call_args_list]\n    assert keys == [order.checkout_id, order.checkout_id]"
    },
    {
      id: "tests-deferred-constraint",
      title: "The database invariant is never committed",
      context: "The production database defers a balanced-ledger constraint until transaction commit, but the test rolls back fixtures automatically.",
      code: "def test_unbalanced_ledger_is_rejected(db):\n    db.add(LedgerEntry(debit=100, credit=0))\n    db.flush()\n    # fixture rollback happens after the test",
      question: "Why can an invalid ledger implementation pass?",
      hint: "A deferred constraint is checked at a different transaction boundary than flush.",
      answer: "flush does not check the deferred constraint. Commit deliberately and assert the exact named integrity failure at commit.",
      distractors: [
        wrong("Call db.flush twice so both insertion and constraint validation queues are guaranteed to run before fixture rollback.", "Repeated flushes do not change a constraint explicitly deferred until commit and still provide no expected failure oracle."),
        wrong("Query the new ledger row after flush and assert its debit differs from its credit, documenting the invalid fixture clearly.", "Observing the invalid row proves setup, not enforcement; the production promise is that the transaction cannot commit it."),
        wrong("Disable fixture rollback so the database eventually validates the row when the test connection closes at suite completion.", "Late implicit behavior makes isolation unsafe and does not attribute the expected constraint failure to this specific test." )
      ],
      correctIndex: 2,
      explanation: "The test stops before the database's enforcement point and asserts nothing. Automatic rollback lets the invalid transaction disappear without ever challenging the invariant.",
      principle: "Exercise database guarantees at the transaction phase where production enforces them. Use a real compatible database, explicitly reach commit, assert the named violation, and restore isolation with a separate outer transaction or cleanup strategy.",
      correctedCode: "def test_unbalanced_ledger_is_rejected(db):\n    db.add(LedgerEntry(debit=100, credit=0))\n    with pytest.raises(IntegrityError, match=\"ledger_balanced\"):\n        db.commit()"
    },
    {
      id: "tests-pagination-contract",
      title: "Only the first API page is tested",
      context: "The export must include all records and follow next_token until the provider returns None.",
      code: "def test_export(provider):\n    provider.list_records.return_value = Page(items=[record(1)], next_token=None)\n    assert export_records(provider) == [record(1)]",
      question: "Which regression can this test never detect?",
      hint: "The fixture makes initial and terminal page behavior happen in one response.",
      answer: "Broken token handling still passes. Script two pages and assert the aggregate records and requested token sequence.",
      distractors: [
        wrong("Increase the first page to the provider's maximum size so the export test covers realistic production cardinality.", "A large terminal page still exercises no cursor transition and cannot detect skipped, repeated, or incorrect continuation tokens."),
        wrong("Assert provider.list_records is called once so accidental extra requests cannot increase latency for single-page exports.", "The one-call assertion reinforces only the terminal case and gives no evidence that multi-page exports ever continue correctly."),
        wrong("Randomize the item count on the first page so CI eventually exercises both small and large provider responses.", "Item count is not the continuation contract, and uncontrolled randomness still supplies no nonterminal token or deterministic oracle." )
      ],
      correctIndex: 3,
      explanation: "The only response is terminal. Any implementation that returns first-page items, regardless of its cursor logic, satisfies the test.",
      principle: "Contract tests for pagination must exercise state transitions, not only page contents. Provide nonterminal, partial, empty-with-token, and terminal responses as supported, then assert requested cursors, aggregate output, and forward progress.",
      correctedCode: "def test_export_follows_tokens(provider):\n    provider.list_records.side_effect = [\n        Page(items=[record(1)], next_token=\"p2\"),\n        Page(items=[record(2)], next_token=None),\n    ]\n\n    assert export_records(provider) == [record(1), record(2)]\n    assert [call.kwargs[\"token\"] for call in provider.list_records.call_args_list] == [None, \"p2\"]"
    },
    {
      id: "tests-wire-format-bypass",
      title: "The test bypasses the event wire contract",
      context: "Producers publish JSON and consumers depend on exact field names, enum values, and timezone serialization.",
      code: "def test_consumer():\n    event = OrderCreated(order_id=\"o1\", status=Status.PAID, created_at=fixed_time)\n    consumer.handle(event)\n    assert orders.get(\"o1\").status == Status.PAID",
      question: "What integration risk remains invisible?",
      hint: "Production does not pass an already constructed Python model across the broker.",
      answer: "The test skips JSON serialization and parsing, so incompatible fields or enum and time encodings still pass. Round-trip the real wire payload through the consumer boundary.",
      distractors: [
        wrong("Mock orders.get so the test remains a pure consumer unit test and no repository implementation can make it flaky.", "More mocking moves farther from the serialization boundary and still cannot reveal a payload the production parser rejects."),
        wrong("Compare the in-memory event to another OrderCreated instance before handling it, proving model equality for every field.", "Model equality verifies Python construction, not the JSON names, encodings, omissions, or compatibility behavior used on the broker."),
        wrong("Add assertions for order_id and created_at after handling so more of the consumer's persisted mapping is covered.", "Additional outcome checks are useful but an already parsed object still bypasses the wire-format failures at issue." )
      ],
      correctIndex: 0,
      explanation: "Direct model construction omits the producer-consumer compatibility boundary. A renamed key or changed enum encoding can break every real message while this test remains green.",
      principle: "Place at least one contract test on each serialized boundary shared across deployable components. Use representative bytes from the real serializer, parse them through the consumer entry point, and cover additive old-new version compatibility explicitly.",
      correctedCode: "def test_consumer_from_wire_payload():\n    payload = b'{\"order_id\":\"o1\",\"status\":\"paid\",\"created_at\":\"2030-01-01T00:00:00Z\"}'\n\n    consumer.handle_message(payload)\n\n    order = orders.get(\"o1\")\n    assert order.status == Status.PAID"
    }
  ]
};
