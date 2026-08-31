export const CONCEPT_ARTICLES_EXPANSION_CORE = {
  "functions-class-level-flags": {
    title: "Instance state must be allocated per owner",
    intro: "A mutable class attribute belongs to the class, so instances that appear independent can silently exchange state across tenant boundaries.",
    keyPoints: [
      "Allocate tenant-specific collections in __init__ so each instance receives a distinct object.",
      "Test two instances in one process because a single-instance test cannot reveal class-level sharing."
    ],
    example: {
      code: `class TenantFlags:
    def __init__(self):
        self.enabled = set()

left = TenantFlags()
right = TenantFlags()`,
      explanation: "Mutating left.enabled now has no path to right.enabled because the sets have separate identities."
    },
    reviewLens: "For every mutable class attribute, ask whether sharing across all instances is an explicit domain invariant or an ownership bug."
  },
  "functions-validate-before-mutation": {
    title: "Validate first, then cross the mutation boundary",
    intro: "Rejecting a request after changing caller objects leaves hidden partial state that retries can apply a second time.",
    keyPoints: [
      "Check operation-wide preconditions before the first mutation, write, or external side effect.",
      "For every rejected input, assert that caller-owned values remain byte-for-byte or field-for-field unchanged."
    ],
    example: {
      code: `def apply_discount(items, percent):
    if not 0 <= percent <= 1:
        raise ValueError("invalid percent")
    for item in items:
        item.price *= 1 - percent`,
      explanation: "An invalid percentage now exits before any line item changes, making a corrected retry safe."
    },
    reviewLens: "Trace the exceptional path after each mutation and identify what the caller, database, or next retry can still observe."
  },
  "functions-cached-property-stale": {
    title: "Derived caches need complete invalidation",
    intro: "A cached property is a stored snapshot, not a live formula. Mutable dependencies can make that snapshot wrong after the first read.",
    keyPoints: [
      "List every field that shapes the derived value and every method capable of changing those fields.",
      "Prefer recomputation when the invalidation graph is broader or riskier than the performance benefit."
    ],
    example: {
      code: `class Invoice:
    @property
    def total(self):
        return sum(line.amount for line in self.lines)`,
      explanation: "The total is recomputed from current lines, so a read after add_line cannot reuse an earlier amount."
    },
    reviewLens: "Test read-mutate-read sequences; an initial-value test says nothing about whether a derived cache remains coherent."
  },
  "functions-contextvar-mutable-default": {
    title: "Context-local bindings still require fresh values",
    intro: "ContextVar isolates bindings made with set, but it cannot isolate in-place writes to one mutable default dictionary.",
    keyPoints: [
      "Bind a new request-owned value at entry rather than mutating a process-owned default object.",
      "Use the token returned by set to reset context state reliably on success, failure, and cancellation."
    ],
    example: {
      code: `token = request_tags.set({})
try:
    current = request_tags.get()
    request_tags.set({**current, "tenant": tenant_id})
finally:
    request_tags.reset(token)`,
      explanation: "Copy-on-write creates a contextual value, and reset prevents request metadata from surviving the request scope."
    },
    reviewLens: "Interleave two contexts mentally and flag any mutable object obtained from a default without a preceding context-specific set."
  },
  "functions-loop-rebinding": {
    title: "Rebinding is not collection replacement",
    intro: "A for-loop target is a local name. Pointing it at a new immutable record does not update the element stored in the source collection.",
    keyPoints: [
      "Choose explicitly between in-place mutation, indexed replacement, and returning a transformed collection.",
      "For immutable domain records, a new collection usually makes ownership and rollback behavior clearest."
    ],
    example: {
      code: `def activate(users):
    return [
        replace(user, active=True)
        for user in users
    ]`,
      explanation: "Every replacement is retained in the returned list while the caller's original records remain unchanged."
    },
    reviewLens: "When a loop assigns to its target name, locate the concrete container write or returned value that preserves the assignment."
  },
  "functions-cache-invalidation": {
    title: "A cache contract includes the write path",
    intro: "Caching reads without coordinating successful writes creates indefinite stale state even when both functions are individually correct.",
    keyPoints: [
      "Define whether the product requires read-after-write consistency, bounded staleness, or eventual refresh.",
      "Evict or update only after authoritative persistence succeeds so a failed write cannot become cached truth."
    ],
    example: {
      code: `def set_quota(account_id, value):
    repo.set_quota(account_id, value)
    quota_cache.pop(account_id, None)`,
      explanation: "A later read must reload the committed value, while a failed write leaves the prior cache entry consistent."
    },
    reviewLens: "For each cached read, search for every writer and ask what a reader in this process sees immediately after that writer returns."
  },
  "functions-process-local-dedup": {
    title: "State lifetime must match the protected invariant",
    intro: "A process-local set disappears on restart and diverges across replicas, while queue redelivery and customer charges outlive both.",
    keyPoints: [
      "Place deduplication state in a durable shared system that can make one atomic claim per operation.",
      "Carry the same idempotency key to an external provider because local persistence cannot resolve an ambiguous remote timeout."
    ],
    example: {
      code: `def handle(event):
    if not claims.insert_if_absent(event.id):
        return
    gateway.charge(
        event.amount,
        idempotency_key=event.id,
    )`,
      explanation: "All workers share the claim, and provider retries identify one logical money movement by the same event ID."
    },
    reviewLens: "Compare the scope and lifetime of protective state with crashes, deploys, replicas, redelivery windows, and external effects."
  },
  "functions-lazy-snapshot": {
    title: "Lazy results observe later state",
    intro: "A generator expression delays iteration and predicate evaluation, so a result can describe a different moment from the function call.",
    keyPoints: [
      "Document whether an API returns a live view, one-pass stream, or immutable point-in-time snapshot.",
      "Materialize inside the function when audit, billing, or authorization decisions require call-time evidence."
    ],
    example: {
      code: `def active_names(users):
    return tuple(
        user.name for user in users
        if user.active
    )`,
      explanation: "Both filtering and name extraction finish before return, so later user mutation cannot rewrite the audit value."
    },
    reviewLens: "At every returned generator, ask which objects will be read later and whether callers expect those objects' current or future state."
  },

  "errors-wide-keyerror-scope": {
    title: "Translate the operation, not merely the type",
    intro: "One exception class can arise from several operations. A wide try block can label an internal rendering defect as expected missing configuration.",
    keyPoints: [
      "Wrap only the lookup whose absence the boundary knows how to translate into a domain error.",
      "Let the same exception type from later, unrelated code retain its original operational meaning."
    ],
    example: {
      code: `try:
    currency = config[order.region]
except KeyError as error:
    raise ConfigurationMissing(
        order.region
    ) from error

return render_receipt(order, currency)`,
      explanation: "A missing region is translated, while a KeyError raised by rendering remains visible as a rendering defect."
    },
    reviewLens: "Inside each try suite, enumerate every expression capable of raising the caught type and verify they deserve identical recovery."
  },
  "errors-exit-suppression": {
    title: "Context-manager exits decide propagation",
    intro: "The return from __exit__ is control flow: a truthy value tells Python that an active exception has been fully handled.",
    keyPoints: [
      "Return False or None when cleanup and instrumentation should leave the original outcome unchanged.",
      "Suppress only a deliberately handled failure and prevent downstream success transitions on that path."
    ],
    example: {
      code: `def __exit__(self, exc_type, exc, tb):
    metrics.increment("payment_attempts")
    return False`,
      explanation: "Instrumentation runs for every attempt, but a gateway exception still leaves the with statement as an exception."
    },
    reviewLens: "Inspect every __exit__ return alongside the code after with, especially code that commits, acknowledges, or marks success."
  },
  "errors-ack-in-finally": {
    title: "Acknowledgement is a success transition",
    intro: "A finally block runs after failed work too. Acknowledging there turns a recoverable database outage into permanent message loss.",
    keyPoints: [
      "Acknowledge only after every effect required by the consumer's completion contract is durable.",
      "Make effects idempotent because a crash after commit but before acknowledgement can still cause redelivery."
    ],
    example: {
      code: `def consume(message):
    update_customer(message)
    broker.ack(message)`,
      explanation: "A failed update escapes before acknowledgement; a successful durable update reaches the broker transition."
    },
    reviewLens: "Inject failure before commit, after commit, and before acknowledgement, then state how each path recovers without loss."
  },
  "errors-retry-fallthrough": {
    title: "Retry exhaustion needs an explicit outcome",
    intro: "A bounded loop is incomplete unless its last failure escapes. Falling off the function silently converts unavailability into None.",
    keyPoints: [
      "On the final permitted failure, re-raise or translate the exception instead of scheduling another delay.",
      "Keep normal return values disjoint from unavailable, exhausted, and not-found outcomes."
    ],
    example: {
      code: `for attempt in range(max_attempts):
    try:
        return provider.load(account_id)
    except ProviderTimeout:
        if attempt == max_attempts - 1:
            raise
        sleep(backoff(attempt))`,
      explanation: "The final timeout remains a failure, and no delay is paid when there is no subsequent attempt."
    },
    reviewLens: "Trace control after the final caught exception and identify the exact value or exception the caller receives."
  },
  "errors-handler-order": {
    title: "Specific exception policy comes first",
    intro: "Python selects the first matching handler, so a base-class clause can make a later subtype recovery path unreachable.",
    keyPoints: [
      "Order clauses from specific operational categories to broader boundary translations.",
      "Review the dependency's exception inheritance tree instead of inferring relationships from class names."
    ],
    example: {
      code: `try:
    provider.send(payload)
except ProviderRateLimited as error:
    schedule_retry(error.retry_after)
except ProviderError as error:
    raise DeliveryFailed() from error`,
      explanation: "Rate limiting receives its recoverable policy before the remaining provider failures are translated."
    },
    reviewLens: "For every later except clause, ask whether any earlier type is its ancestor and therefore shadows it."
  },
  "errors-string-classification": {
    title: "Human messages are not recovery protocols",
    intro: "Exception wording changes with SDK releases, localization, and nested causes. Text search can silently invert retry policy.",
    keyPoints: [
      "Use documented subclasses, status values, or structured reason codes for machine decisions.",
      "Keep unknown failures visible rather than guessing that an unfamiliar message is transient."
    ],
    example: {
      code: `try:
    return provider.fetch()
except ProviderTimeout:
    return retry_later()
except ProviderError:
    raise`,
      explanation: "The SDK's typed contract drives recovery while unrelated provider failures retain their original path."
    },
    reviewLens: "Search handlers for substring tests on str(error) and replace each with the provider's stable machine-readable signal."
  },
  "errors-public-detail-leak": {
    title: "Diagnostics and public errors need separate channels",
    intro: "Raw exception messages may carry SQL, hosts, paths, tokens, and customer identifiers that do not belong in an internet response.",
    keyPoints: [
      "Log detailed exceptions in access-controlled telemetry and attach a non-secret correlation identifier.",
      "Return a stable sanitized error shape that does not change with internal libraries or infrastructure."
    ],
    example: {
      code: `incident_id = uuid4().hex
logger.exception(
    "create_order failed",
    extra={"incident_id": incident_id},
)
return {
    "error": "internal_error",
    "incident_id": incident_id,
}`, 
      explanation: "Operators retain a searchable traceback, while customers receive only a stable code and correlation handle."
    },
    reviewLens: "Seed representative exception messages with secrets and internal names, then assert that none can reach body, headers, or redirects."
  },
  "errors-integrity-cause": {
    title: "Constraint identity determines domain meaning",
    intro: "IntegrityError is a transport family, not one business outcome. Only a specific uniqueness violation proves an operation already exists.",
    keyPoints: [
      "Inspect stable constraint metadata before translating a database failure into a domain conflict.",
      "Re-raise foreign-key, null, check, and unrelated unique violations so defects remain actionable."
    ],
    example: {
      code: `try:
    repository.insert(operation)
except IntegrityError as error:
    if error.constraint_name != "uq_request_key":
        raise
    raise OperationAlreadyExists(
        operation.request_key
    ) from error`,
      explanation: "Only the atomic idempotency conflict becomes normal duplicate behavior; neighboring integrity failures stay visible."
    },
    reviewLens: "List every constraint the write can violate and map each one independently to retry, client response, or incident behavior."
  },

  "tests-unawaited-coroutine": {
    title: "Async tests must drive work to completion",
    intro: "Calling an async function only constructs a coroutine. Until it is awaited or scheduled, no branch or exception inside it executes.",
    keyPoints: [
      "Await the public operation before asserting the returned value, durable effect, or promised failure.",
      "Treat unawaited-coroutine warnings as test failures because they often reveal entirely unexecuted behavior."
    ],
    example: {
      code: `@pytest.mark.asyncio
async def test_charge_returns_receipt():
    receipt = await charge_customer(valid_card)
    assert receipt.provider_id == "receipt-1"`,
      explanation: "The event loop executes the charge path, and the assertion checks a concrete value from its completed result."
    },
    reviewLens: "For every coroutine created in a test, find the await, task owner, or gather call that observes its completion."
  },
  "tests-circular-oracle": {
    title: "The oracle must be able to disagree",
    intro: "Expected values derived with the production calculator can repeat the same wrong rate or rounding rule as the code under test.",
    keyPoints: [
      "Use reviewed business examples, hand calculations, or an independently governed reference implementation.",
      "Select cases at jurisdiction and rounding boundaries where plausible implementations produce different answers."
    ],
    example: {
      code: `invoice = invoice_for(
    region="CA",
    subtotal=Decimal("100.00"),
)
assert invoice_total(invoice) == Decimal("107.25")`,
      explanation: "The literal reviewed amount will disagree when the production rate or cent-rounding policy changes incorrectly."
    },
    reviewLens: "Trace every expected value to its source and flag any path that calls the same helper, table, or formula as actual."
  },
  "tests-mocked-tenant-filter": {
    title: "Test isolation where the query enforces it",
    intro: "A mock that returns only safe rows cannot reveal a production repository query that forgot its tenant predicate.",
    keyPoints: [
      "Put adversarial records for two tenants in the same realistic database test fixture.",
      "Exercise the actual repository query and assert that no identifier or payload crosses the ownership boundary."
    ],
    example: {
      code: `db.insert(order_for("tenant-a"))
db.insert(order_for("tenant-b"))

orders = repo.list_orders("tenant-a")
assert {
    order.tenant_id for order in orders
} == {"tenant-a"}`, 
      explanation: "The test fails if the production predicate is absent even when both tenants have otherwise valid records."
    },
    reviewLens: "Locate the layer that actually enforces each security invariant and require at least one non-mocked adversarial test there."
  },
  "tests-money-wide-tolerance": {
    title: "Tolerance must come from the domain",
    intro: "A convenient numerical tolerance can certify customer-visible overcharges. Currency contracts usually define exact minor-unit rounding.",
    keyPoints: [
      "Represent money with Decimal or integer minor units and assert the exact post-rounding amount.",
      "Add a nearby wrong-cent result to prove the assertion rejects errors just beyond the contract."
    ],
    example: {
      code: `def test_total_rounds_to_cents():
    total = calculate_total(invoice)
    assert total == Decimal("19.99")`,
      explanation: "A result of 19.98 or 20.00 now fails instead of hiding inside a broad floating-point tolerance."
    },
    reviewLens: "Translate every approx tolerance into its accepted numeric interval and compare that interval with customer impact."
  },
  "tests-retry-idempotency": {
    title: "Retry tests must prove one logical effect",
    intro: "Attempt count and eventual success do not show that an ambiguous first charge and its retry represent one money movement.",
    keyPoints: [
      "Model a timeout after the provider may have accepted the first request, not only a pre-send connection failure.",
      "Assert every attempt carries one stable operation key and that durable provider or ledger state contains one effect."
    ],
    example: {
      code: `checkout(order, gateway)
keys = [
    call.kwargs["idempotency_key"]
    for call in gateway.charge.call_args_list
]
assert keys == [order.checkout_id] * 2`,
      explanation: "The assertion ties both transport attempts to one checkout identity instead of merely counting calls."
    },
    reviewLens: "For every retried write, test the ambiguity window and verify identity, final state, and absence of duplicate effects."
  },
  "tests-deferred-constraint": {
    title: "Reach the database's real enforcement point",
    intro: "Flush sends statements, but a deferred constraint may not run until commit. Fixture rollback can hide the invalid transaction forever.",
    keyPoints: [
      "Use the same database semantics as production for constraints, isolation, and transaction timing.",
      "Explicitly reach commit and assert the named violation while preserving test cleanup outside that transaction."
    ],
    example: {
      code: `db.add(
    LedgerEntry(debit=100, credit=0)
)
with pytest.raises(
    IntegrityError,
    match="ledger_balanced",
):
    db.commit()`,
      explanation: "The assertion challenges the invariant at commit, where the production database actually evaluates it."
    },
    reviewLens: "Map each persistence guarantee to statement, flush, commit, or concurrency boundaries and make the test cross the same boundary."
  },
  "tests-pagination-contract": {
    title: "Pagination tests need a cursor transition",
    intro: "A terminal first page lets implementations ignore cursor logic entirely. Multi-page behavior requires at least one nonterminal transition.",
    keyPoints: [
      "Script ordered provider responses with a continuation token followed by an explicit terminal signal.",
      "Assert aggregate records and the exact request-cursor sequence so skips and repeats both fail."
    ],
    example: {
      code: `provider.list_records.side_effect = [
    Page([record(1)], next_token="p2"),
    Page([record(2)], next_token=None),
]

assert export_records(provider) == [
    record(1), record(2)
]`,
      explanation: "The implementation must request a second page and preserve both records in the exported result."
    },
    reviewLens: "Include nonterminal, terminal, and any provider-supported empty-with-token cases, then verify forward progress explicitly."
  },
  "tests-wire-format-bypass": {
    title: "Shared schemas live on the wire",
    intro: "Constructing a Python model bypasses JSON names, enum encodings, omitted fields, and timezone formats used between deployable services.",
    keyPoints: [
      "Feed representative serialized bytes through the same parser and entry point that production consumers use.",
      "Exercise old-new compatibility during additive migrations instead of testing only the current in-memory model."
    ],
    example: {
      code: `payload = (
    b'{"order_id":"o1","status":"paid",'
    b'"created_at":"2030-01-01T00:00:00Z"}'
)
consumer.handle_message(payload)
assert orders.get("o1").status == Status.PAID`,
      explanation: "Field names and encodings must survive the real parsing boundary before the business assertion can pass."
    },
    reviewLens: "At every broker or HTTP boundary, require a test that starts with bytes produced by the real serializer contract."
  }
};
