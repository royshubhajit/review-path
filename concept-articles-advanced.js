export const CONCEPT_ARTICLES_ADVANCED = {
  "tests-truthy": {
    title: "Assertions Must Exclude Wrong Answers",
    intro: "A truthy assertion proves only that a value is not falsy. Business rules usually promise a specific value or property.",
    keyPoints: [
      "Name plausible wrong results and make sure the assertion rejects each one.",
      "Test valid falsy outcomes separately when zero, False, or an empty collection belongs to the contract."
    ],
    example: {
      code: `fee = price_for(member)\nassert fee == Decimal("4.50")`,
      explanation: "Exact equality rejects every other nonzero fee; assert fee would accept a serious pricing error."
    },
    reviewLens: "Read each assertion backward: list the incorrect values that would still make it pass."
  },
  "tests-authorization": {
    title: "Prove the Denied Path",
    intro: "An authorization contract has two halves: the permitted actor succeeds and a realistic unpermitted actor learns nothing.",
    keyPoints: [
      "Use another authenticated tenant or owner as the high-value negative case, not only an anonymous request.",
      "Check both denial and absence of protected fields, because an error response can still leak data."
    ],
    example: {
      code: `response = client.get("/accounts/A/report", user=tenant_b)\nassert response.status_code == 403\nassert "balance" not in response.text`,
      explanation: "The test crosses the ownership boundary and checks that the response does not disclose the protected value."
    },
    reviewLens: "For every allow test, look for the nearest believable authenticated actor who must be denied."
  },
  "tests-implementation": {
    title: "Test Outcomes, Not the Wiring Diagram",
    intro: "Private calls are one way to produce behavior, not usually the behavior itself. Tests tied to that sequence punish safe refactoring.",
    keyPoints: [
      "Assert returned state and durable effects that a caller can observe.",
      "Mock true boundaries such as a payment gateway, while leaving replaceable internal helpers unconstrained."
    ],
    example: {
      code: `order = checkout(cart)\nassert order.status == "confirmed"\nassert receipt_outbox.count_for(order.id) == 1`,
      explanation: "The assertions survive a merge or rename of internal helpers but still catch missing confirmation or duplicate receipts."
    },
    reviewLens: "If renaming or combining private methods breaks the test without changing output, the test is overspecified."
  },
  "tests-time": {
    title: "Verify Delay Policy Without Waiting",
    intro: "Real time makes a unit test slow and scheduler-dependent. The useful fact is which delay the code requested.",
    keyPoints: [
      "Inject a sleeper, clock, or scheduler at the point where policy meets time.",
      "Assert the requested duration and retry count instead of measuring elapsed wall time."
    ],
    example: {
      code: `delays = []\nretry(operation, sleep=delays.append)\nassert delays == [0.25, 0.5]`,
      explanation: "Appending records the backoff decisions instantly and cannot fail because a CI worker was descheduled."
    },
    reviewLens: "Flag sleep calls and elapsed-time assertions in unit tests; ask which clock boundary can be controlled."
  },
  "tests-boundary-empty": {
    title: "Test the Empty Partition",
    intro: "Empty input often follows a different branch from ordinary input. A larger happy-path example gives no evidence about that branch.",
    keyPoints: [
      "Derive cases from the contract's input partitions: empty, singleton, boundary, invalid, and normal.",
      "Assert the promised sentinel directly so None is not confused with an exception or empty object."
    ],
    example: {
      code: `assert first_alert([]) is None\nassert first_alert([alert]) is alert`,
      explanation: "The pair distinguishes the no-result contract from the smallest non-empty case."
    },
    reviewLens: "When every fixture contains several items, search the contract for behavior at zero and one item."
  },
  "tests-private-method": {
    title: "Private Collaborators Are Not the Contract",
    intro: "A test can observe every helper call and still miss a broken public outcome. Durable state and emitted records are stronger evidence.",
    keyPoints: [
      "Inspect state through a public repository or owned boundary after the operation completes.",
      "Assert the semantic event, including its identity, rather than merely that an emit helper ran."
    ],
    example: {
      code: `approve(order_id)\nassert orders.get(order_id).approved\nassert events.for_order(order_id) == ["OrderApproved"]`,
      explanation: "This catches an event for the wrong order or a missing persisted transition while allowing internal reorganization."
    },
    reviewLens: "Replace assertions about underscored methods with the state or interaction those methods are meant to create."
  },
  "tests-clock-boundary": {
    title: "Freeze the Exact Time Boundary",
    intro: "Sleeping moves past a boundary without proving the equality case. A controlled clock can place the system exactly on either side.",
    keyPoints: [
      "Set one explicit timezone-aware instant and inject it into the code under test.",
      "Exercise equality separately when the rule uses <= or >=; one millisecond later is not equivalent evidence."
    ],
    example: {
      code: `now = datetime(2030, 1, 1, tzinfo=UTC)\nclock.set(now)\nassert Coupon(expires_at=now, clock=clock).expired()`,
      explanation: "The case directly proves that expiration begins at the documented instant, with no race against the machine clock."
    },
    reviewLens: "For time comparisons, translate the operator into cases just before, exactly at, and just after the threshold."
  },
  "tests-unordered-results": {
    title: "Match Assertion Shape to the Contract",
    intro: "Sequence equality invents an order guarantee. For unordered results, it turns equivalent output into a failure.",
    keyPoints: [
      "Use sets for unique unordered membership and counters when duplicate counts matter.",
      "Do not sort production output solely to satisfy a test unless order is a caller-visible requirement."
    ],
    example: {
      code: `actual = enabled_features(user)\nassert set(actual) == {"search", "export"}`,
      explanation: "The assertion checks every required feature and rejects extras without constraining iteration order."
    },
    reviewLens: "Ask whether callers rely on position, membership, or multiplicity, then check that the assertion uses the same model."
  },
  "tests-broad-exception": {
    title: "Assert the Domain Failure Precisely",
    intro: "A broad exception check lets programming bugs and infrastructure outages masquerade as the expected rejection.",
    keyPoints: [
      "Name the narrow exception type that the public API promises.",
      "Inspect structured context callers depend on, such as the normalized identifier or conflicting record."
    ],
    example: {
      code: `with pytest.raises(QuotaExceeded) as raised:\n    reserve(account, 11)\nassert raised.value.account_id == account.id`,
      explanation: "An AttributeError no longer passes, and the test proves the error carries actionable domain context."
    },
    reviewLens: "Treat pytest.raises(Exception) as a gap unless the API intentionally exposes any exception whatsoever."
  },
  "tests-shared-fixture": {
    title: "Mutable Fixtures Need Test Ownership",
    intro: "A broad-scoped fixture is one object reused by many tests. Mutating it makes results depend on order and prior failures.",
    keyPoints: [
      "Use function scope for mutable domain objects unless sharing is the behavior under test.",
      "Prefer a cheap factory over cleanup code, which may not run after a failed assertion."
    ],
    example: {
      code: `@pytest.fixture\ndef cart():\n    return Cart(items=[])`,
      explanation: "Every test receives a fresh list, so appending in one test cannot alter another test's starting state."
    },
    reviewLens: "Compare fixture scope with object mutability; module or session scope plus append/update is a warning sign."
  },
  "tests-invariant": {
    title: "Use Properties for Conservation Rules",
    intro: "Examples document familiar cases; invariants cover families of inputs. Monetary splits should conserve value for every valid input.",
    keyPoints: [
      "State what must always remain true: total, cardinality, bounds, or ordering.",
      "Keep a few readable examples, then generate inputs to challenge the invariant without prescribing one algorithm."
    ],
    example: {
      code: `@given(total=st.integers(0, 10_000), n=st.integers(1, 20))\ndef test_allocations_conserve_total(total, n):\n    assert sum(allocate(total, n)) == total`,
      explanation: "The property catches lost or invented units over many totals and recipient counts."
    },
    reviewLens: "When the requirement says every, always, or preserves, look for a property test alongside examples."
  },
  "tests-concurrency-sleep": {
    title: "Schedule the Race Deliberately",
    intro: "A sleep only hopes that workers overlap. It proves neither the contested interleaving nor that work has finished.",
    keyPoints: [
      "Place a barrier or event immediately before the operation whose race matters.",
      "Join every worker before asserting final state and surface exceptions from worker threads."
    ],
    example: {
      code: `barrier = Barrier(2)\nthreads = [Thread(target=create_after, args=(barrier, "K")) for _ in range(2)]\nfor t in threads: t.start()\nfor t in threads: t.join()`,
      explanation: "Both workers are forced to reach the same boundary, and the assertion can run only after both complete."
    },
    reviewLens: "A concurrency test using time.sleep without a barrier, event, or join has not established its schedule."
  },
  "bonus-tests": {
    title: "A Status Code Is Only One Promise",
    intro: "Creation can return 201 while omitting the identifier or failing to persist the resource. Test the relationship between response and state.",
    keyPoints: [
      "Extract the returned identifier and use it in the next assertion.",
      "Verify the durable resource matches the request, not merely that a collection count changed."
    ],
    example: {
      code: `response = client.post("/notes", json={"text": "hi"})\nnote_id = response.json()["id"]\nassert notes.get(note_id).text == "hi"`,
      explanation: "The response body and persisted record are linked by the same identifier."
    },
    reviewLens: "List every observable promise of a successful endpoint: status, body, headers, state, and emitted effects."
  },
  "test-2-tests-no-assertion": {
    title: "Execution Alone Is Not a Test Oracle",
    intro: "Calling code without checking its result proves only that this input did not raise. Almost any incorrect result still passes.",
    keyPoints: [
      "Write the expected business outcome before arranging the fixture.",
      "Choose an assertion that fails for a missing, partial, or excessive discount."
    ],
    example: {
      code: `total = invoice_total(premium_invoice)\nassert total == Decimal("80.00")`,
      explanation: "The expected total is the oracle; a calculation that silently returns 100.00 now fails."
    },
    reviewLens: "Scan tests for meaningful assertions after the action, not merely setup and a function call."
  },
  "test-2-tests-real-sleep": {
    title: "Control Retry Time at Its Boundary",
    intro: "Sleeping after an action does not prove that the implementation requested a delay. It only slows the test before inspecting a counter.",
    keyPoints: [
      "Pass a fake scheduler or sleeper into retry code and record its calls.",
      "Keep the attempt assertion separate from the delay-policy assertion so failures explain themselves."
    ],
    example: {
      code: `clock = FakeScheduler()\nretry_job(scheduler=clock)\nassert clock.delays == [5]\nassert attempts() == 2`,
      explanation: "The test proves both policy and behavior immediately, without relying on elapsed time."
    },
    reviewLens: "If a test sleeps after calling the unit, ask whether that sleep affects the unit at all."
  },
  "test-2-tests-shared-fixture": {
    title: "Module Globals Leak Between Tests",
    intro: "A mutable module value survives for the entire test process. One append can change the precondition of every later test.",
    keyPoints: [
      "Construct fresh nested containers, not just a new outer reference to the same list.",
      "Avoid cleanup as the isolation mechanism because failures can skip restoration."
    ],
    example: {
      code: `def user_fixture():\n    return {"roles": []}\n\ndef test_admin():\n    user = user_fixture()`,
      explanation: "The factory creates a new roles list for each call, so execution order cannot alter the baseline."
    },
    reviewLens: "Look above the test functions for dictionaries, lists, or model instances that tests mutate in place."
  },
  "final-test-tests-happy-only": {
    title: "Cover Contract Partitions, Not One Sample",
    intro: "A valid payload exercises only the parser's success path. Empty and malformed input invoke distinct control flow and error contracts.",
    keyPoints: [
      "Turn each documented outcome into at least one representative case.",
      "Assert the exact failure type or result for malformed input rather than accepting any exception."
    ],
    example: {
      code: `assert parse("") is None\nwith pytest.raises(InvalidPayload):\n    parse("{")`,
      explanation: "The two cases distinguish the empty-input sentinel from a syntax failure."
    },
    reviewLens: "Map the prose contract to test names; any named outcome without a test is an uncovered partition."
  },
  "final-test-tests-private-calls": {
    title: "Refactors Should Not Rewrite Behavior Tests",
    intro: "Private call counts freeze today's decomposition. Combining helpers can preserve the public result and write while making such a test fail.",
    keyPoints: [
      "Observe the return value and committed state through stable interfaces.",
      "Assert call order only when order is itself externally significant, such as commit before acknowledgement."
    ],
    example: {
      code: `result = service.handle(raw)\nassert result == expected\nassert repository.load(result.id) == expected`,
      explanation: "The test protects the public transformation and persistence without dictating which helpers exist."
    },
    reviewLens: "Ask whether a behavior-preserving helper merge would fail; if yes, move the assertion outward."
  },
  "time-n-plus-one": {
    title: "Count Round Trips Inside Loops",
    intro: "A constant-looking lookup becomes one remote call per row. At production cardinality, latency and database load grow together.",
    keyPoints: [
      "Estimate query count as 1 + N and multiply N by realistic per-call latency.",
      "Batch identifiers or join related data so the number of round trips stays bounded."
    ],
    example: {
      code: `author_ids = {post.author_id for post in posts}\nauthors = repo.get_many(author_ids)\nby_id = {a.id: a for a in authors}`,
      explanation: "One bulk read replaces a lookup for every post while the map keeps local association cheap."
    },
    reviewLens: "Circle database, HTTP, or filesystem calls nested under iteration and calculate how often they run."
  },
  "time-membership": {
    title: "Choose a Structure for Repeated Membership",
    intro: "Membership in a list scans elements until it finds a match. Repeating that scan for another large list multiplies both sizes.",
    keyPoints: [
      "Build a set once when equality membership is the dominant repeated operation.",
      "Confirm that hashing, equality, and loss of duplicate/order information fit the intended lookup semantics."
    ],
    example: {
      code: `blocked = set(blocked_ids)\nvisible = [row for row in rows if row.owner_id not in blocked]`,
      explanation: "Construction is linear and each later lookup is average constant time, giving average O(n + m) work."
    },
    reviewLens: "When you see x in some_list inside a loop, label the sizes of both collections."
  },
  "time-top-one": {
    title: "Selection Does Not Require Sorting",
    intro: "Sorting establishes an order between every element. Finding one extreme needs only the best candidate seen so far.",
    keyPoints: [
      "Use max or min for one result: O(n) comparisons instead of O(n log n).",
      "Define empty-input and tie behavior explicitly; optimization must preserve those contracts."
    ],
    example: {
      code: `best = max(records, key=lambda row: row.updated_at, default=None)`,
      explanation: "A single pass returns the newest record and gives an explicit result for an empty collection."
    },
    reviewLens: "If sorted output is immediately indexed once, ask whether selection is the real operation."
  },
  "time-pop-zero": {
    title: "Use Queue Operations with Queue Storage",
    intro: "Removing index zero from a Python list shifts every remaining reference. Repeating it turns a linear drain into quadratic movement.",
    keyPoints: [
      "Use collections.deque for O(1) appends and removals at both ends.",
      "Copy into the deque when the caller retains ownership of the original list."
    ],
    example: {
      code: `pending = deque(jobs)\nwhile pending:\n    process(pending.popleft())`,
      explanation: "Each front removal is constant time and jobs itself is not consumed."
    },
    reviewLens: "Search loops for pop(0), insert(0, ...), or repeated prefix deletion on lists."
  },
  "time-list-membership": {
    title: "Move the Lookup Cost Out of the Main Loop",
    intro: "A list is fine for traversal but costly as a repeated lookup table. One conversion can remove the nested scan.",
    keyPoints: [
      "Convert the reference collection, not the output-driving collection, to preserve result order and duplicates.",
      "State average-case hashing behavior instead of promising that every set lookup is strictly constant."
    ],
    example: {
      code: `known = set(known_ids)\nmissing = [value for value in source_ids if value not in known]`,
      explanation: "source_ids still determines output order and repeated values, while known supplies fast membership."
    },
    reviewLens: "Check both complexity and semantics when a proposed set conversion moves or removes duplicates."
  },
  "time-sort-each-iteration": {
    title: "Hoist Loop-Invariant Work",
    intro: "If an expensive expression depends only on data that never changes in the loop, recomputing it multiplies cost without changing the result.",
    keyPoints: [
      "Separate one-time preparation from work that truly depends on the current iteration value.",
      "Do not hoist a value whose inputs can mutate or whose function has required side effects."
    ],
    example: {
      code: `ordered = sorted(samples)\nresults = [quantile(ordered, q) for q in requested_quantiles]`,
      explanation: "The O(n log n) sort runs once; each quantile operates on the same stable ordering."
    },
    reviewLens: "For each costly statement in a loop, underline which loop variable it reads; no dependency suggests hoisting."
  },
  "time-recursive-slices": {
    title: "Slices Hide Copying in Recursion",
    intro: "A recursive function may make n calls yet copy a shrinking list at each call. Those copies sum to quadratic work and memory churn.",
    keyPoints: [
      "List slices allocate new lists; values[1:] is not a constant-time view.",
      "Prefer iteration or pass an index when the recursive structure itself is important."
    ],
    example: {
      code: `def total(values):\n    result = 0\n    for value in values:\n        result += value\n    return result`,
      explanation: "The loop visits each value once and creates no shrinking copies or deep call stack."
    },
    reviewLens: "Account for the size of every slice created inside recursion, not just the number of calls."
  },
  "time-top-k-sort": {
    title: "Let k Shape the Algorithm",
    intro: "A full sort orders millions of discarded rows. A bounded heap retains only the small extreme subset the caller requests.",
    keyPoints: [
      "For k much smaller than n, heapq.nlargest or nsmallest uses O(n log k) work.",
      "Check tie ordering and whether deterministic output beyond the key is part of the contract."
    ],
    example: {
      code: `from heapq import nsmallest\nfastest = nsmallest(10, jobs, key=lambda job: job.duration_ms)`,
      explanation: "The heap never needs to establish a total order for jobs outside the ten requested results."
    },
    reviewLens: "When sorted(... )[:k] appears, compare k with production n and inspect tie requirements."
  },
  "time-prefix-sum": {
    title: "Carry Forward Running State",
    intro: "Re-summing each prefix repeats all earlier additions. The intended running total needs only the previous total and the next value.",
    keyPoints: [
      "A loop with sum(values[:i]) performs 1 + 2 + ... + n additions and creates slices.",
      "Use a running accumulator for O(n) work and one output value per input."
    ],
    example: {
      code: `running = 0\ntotals = []\nfor value in values:\n    running += value\n    totals.append(running)`,
      explanation: "Each input contributes once, so the total work grows linearly."
    },
    reviewLens: "Look for reductions over a growing slice inside an index loop."
  },
  "time-repeated-concatenation": {
    title: "Extend Mutable Collections In Place",
    intro: "List addition allocates a new list and copies both operands. Reassigning an ever-growing result recopies all earlier pages.",
    keyPoints: [
      "Use list.extend when one owned list should absorb a sequence of batches.",
      "Keep concatenation when a new independent list is required; performance cannot override ownership."
    ],
    example: {
      code: `records = []\nfor batch in batches:\n    records.extend(batch)`,
      explanation: "Each record is appended into the destination without repeatedly copying the accumulated prefix."
    },
    reviewLens: "Flag result = result + batch inside loops and determine whether result can be safely mutated."
  },
  "time-list-index-loop": {
    title: "Enumerate Positions During Traversal",
    intro: "list.index searches from the start and returns the first equal element. Inside a loop it is both quadratic and wrong for duplicates.",
    keyPoints: [
      "enumerate supplies the actual traversal position in constant time per item.",
      "Equality does not identify an occurrence; equal values can occupy different positions."
    ],
    example: {
      code: `items = ["A", "A"]\nindexed = list(enumerate(items))\n# [(0, "A"), (1, "A")]`,
      explanation: "Both equal occurrences retain their real position without rescanning the list."
    },
    reviewLens: "Inside iteration, treat collection.index(current_item) as a correctness issue before a performance issue."
  },
  "time-nested-any": {
    title: "Turn Repeated Scans into Indexed Membership",
    intro: "any short-circuits only when it finds a match. For common no-match cases, every outer item still scans the full blocked list.",
    keyPoints: [
      "Index stable blocked identifiers once with a set, then perform direct membership checks.",
      "Include worst-case no-match cardinality when estimating nested any or all expressions."
    ],
    example: {
      code: `blocked = set(blocked_customer_ids)\nallowed = [o for o in orders if o.customer_id not in blocked]`,
      explanation: "The nested comparison disappears while the filtering rule stays explicit."
    },
    reviewLens: "Expand any/all generators mentally into nested loops and label the worst-case iterations."
  },
  "bonus-time": {
    title: "Join Immutable String Pieces Once",
    intro: "Strings cannot grow in place. Repeated concatenation may copy the accumulated prefix again and again.",
    keyPoints: [
      "Use str.join when fragments already exist as an iterable of strings.",
      "For incremental streaming output, write to a file-like buffer instead of holding the final string."
    ],
    example: {
      code: `body = "\\n".join(render(row) for row in rows)`,
      explanation: "The final allocation is sized and built once rather than rebuilt for every row."
    },
    reviewLens: "Find += on str or bytes inside large loops and ask whether join or streaming matches consumption."
  },
  "final-test-complexity-query-loop": {
    title: "N Plus One Is a Boundary Problem",
    intro: "Local iteration hides remote cost. Hundreds of rows can create hundreds of serialized database waits and load spikes.",
    keyPoints: [
      "Measure query count, not merely Python loop complexity.",
      "Fetch related records with one join or bounded bulk query, then associate them locally."
    ],
    example: {
      code: `customers = repo.customers_for_orders(orders)\nfor order in orders:\n    emit(order, customers[order.customer_id])`,
      explanation: "The repository boundary owns the bulk access, and report assembly performs only in-memory lookups."
    },
    reviewLens: "Ask how many dependency calls a maximum-size request creates and whether that count is bounded."
  },
  "final-test-complexity-prefix-sum": {
    title: "A Prefix Result Needs One Pass",
    intro: "Slicing and summing from the beginning for every index repeats earlier work. The final element alone has been added n times across the algorithm.",
    keyPoints: [
      "Repeated prefix reductions are O(n²), even when written as a compact comprehension.",
      "itertools.accumulate expresses the same running-state algorithm lazily."
    ],
    example: {
      code: `from itertools import accumulate\ntotals = list(accumulate(values))`,
      explanation: "Accumulate adds each next value to the prior total exactly once."
    },
    reviewLens: "Watch for sum, max, or min repeatedly applied to values[:index] or values[:index + 1]."
  },
  "space-read-all": {
    title: "Stream Large Files Through One Record at a Time",
    intro: "read() holds the whole file, and splitlines() then creates another collection of line objects. Peak memory can exceed twice the input size.",
    keyPoints: [
      "A text file object is already an iterator over lines; consume it directly.",
      "Keep parsing and persistence incremental so processed records become collectible."
    ],
    example: {
      code: `with open(path, encoding="utf-8") as handle:\n    for line in handle:\n        import_line(line)`,
      explanation: "Memory tracks the current buffered line instead of the entire multi-gigabyte file."
    },
    reviewLens: "Look for read(), read_bytes(), or splitlines() before a loop that only needs sequential access."
  },
  "space-count-list": {
    title: "Do Not Materialize Values Just to Count Them",
    intro: "A filtered list retains every matching object until len runs. Counting needs only one integer of state.",
    keyPoints: [
      "Sum 1 for each match to keep auxiliary memory constant.",
      "Remember that a generator expression is consumed once, which is appropriate when only the count is needed."
    ],
    example: {
      code: `failed_count = sum(1 for event in events if event.failed)`,
      explanation: "Each event is inspected and released without building a list of all failures."
    },
    reviewLens: "Flag len([x for ...]) and len(list(iterator)) when the elements are never used afterward."
  },
  "space-deepcopy": {
    title: "Copy Only Along Mutation Boundaries",
    intro: "Deep copying a large payload duplicates its entire reachable object graph. If neither side mutates it, the copy buys no isolation.",
    keyPoints: [
      "Share immutable values safely and copy only metadata or branches that will change.",
      "State the ownership contract before choosing shallow copy, deep copy, or no copy."
    ],
    example: {
      code: `envelope = Envelope(\n    payload=payload,\n    metadata={**metadata, "traced": True},\n)`,
      explanation: "The unchanged payload is shared while the small mapping that is extended receives a new owner."
    },
    reviewLens: "For every deepcopy, identify the later mutation it prevents; no such mutation means the cost needs justification."
  },
  "space-cache": {
    title: "Every Cache Needs a Retention Policy",
    intro: "A process dictionary keyed by user input grows with key cardinality. Without eviction, traffic permanently determines memory use.",
    keyPoints: [
      "Set a size bound based on memory budget and expected value size.",
      "Define freshness and invalidation separately; a size cap alone does not prevent stale results."
    ],
    example: {
      code: `@lru_cache(maxsize=512)\ndef search(query):\n    return run_search(query)`,
      explanation: "Least-recently-used eviction bounds entry count, though the product still needs a freshness strategy."
    },
    reviewLens: "Search for module dictionaries storing request-derived keys and ask when each entry is removed."
  },
  "space-unbounded-queue": {
    title: "Bound Backlog, Not Only Active Work",
    intro: "An unbounded async queue lets a fast producer transfer unlimited memory pressure to the process. await put does not provide backpressure when maxsize is zero.",
    keyPoints: [
      "Choose maxsize from throughput, item size, and acceptable burst duration.",
      "Make producers await a full queue and define shutdown behavior for blocked producers."
    ],
    example: {
      code: `queue = asyncio.Queue(maxsize=200)\n\nasync for event in stream:\n    await queue.put(event)`,
      explanation: "At 200 pending events, the producer pauses until consumers free capacity."
    },
    reviewLens: "Inspect queue construction and compare maximum backlog with the producer-consumer rate gap."
  },
  "space-csv-materialization": {
    title: "CSV Readers Are Already Lazy",
    intro: "Wrapping csv.DictReader in list defeats its streaming interface. Parsed dictionaries for the entire import remain live together.",
    keyPoints: [
      "Iterate the reader inside the open-file context and persist bounded batches if single-row writes are costly.",
      "Keep error reporting incremental with row numbers instead of retaining every row for later validation."
    ],
    example: {
      code: `with open(path, newline="") as handle:\n    for row_number, row in enumerate(csv.DictReader(handle), 2):\n        validate_and_save(row, row_number)`,
      explanation: "Only the parser's buffer and current row need to remain in memory."
    },
    reviewLens: "Remove list(...) around file-backed iterators unless random access or a stable snapshot is truly required."
  },
  "space-bytes-slices": {
    title: "Use Views for Read-Only Byte Windows",
    intro: "A bytes slice allocates and copies its range. Chunking a huge payload this way creates a stream of large temporary allocations.",
    keyPoints: [
      "memoryview exposes zero-copy slices over the original buffer.",
      "The original buffer stays alive while any view exists, so do not retain small views indefinitely."
    ],
    example: {
      code: `view = memoryview(payload)\nfor start in range(0, len(view), chunk_size):\n    checksum(view[start:start + chunk_size])`,
      explanation: "Each window refers to the same payload storage instead of copying chunk bytes."
    },
    reviewLens: "For large bytes objects, inspect slices and ask whether the consumer accepts the buffer protocol."
  },
  "space-unbounded-cache": {
    title: "maxsize=None Means No Eviction",
    intro: "An unlimited lru_cache is effectively permanent memoization. High-cardinality arguments retain both keys and large results for process lifetime.",
    keyPoints: [
      "Use a finite maximum and observe hit rate, entry count, and evictions.",
      "Avoid caching per-request or nearly unique keys whose reuse cannot repay retention."
    ],
    example: {
      code: `@lru_cache(maxsize=256)\ndef lookup(country_code):\n    return load_rules(country_code)`,
      explanation: "A bounded cache suits a small reusable key space and exposes cache_info() for validation."
    },
    reviewLens: "Compare cache key cardinality with maxsize; unlimited plus user-controlled text is an obvious growth path."
  },
  "space-tee-buffer": {
    title: "tee Buffers the Distance Between Consumers",
    intro: "itertools.tee is not two independent streams. Items consumed by the leader are retained until the lagging iterator catches up.",
    keyPoints: [
      "Sequentially exhausting one tee before the other can buffer the entire input.",
      "Combine operations in one pass when both consumers can handle each item together."
    ],
    example: {
      code: `for event in events:\n    validate(event)\n    archive(event)`,
      explanation: "Neither operation can lag by an input-sized distance, so no hidden replay buffer accumulates."
    },
    reviewLens: "When tee appears, trace how far each derived iterator can advance ahead of the others."
  },
  "space-log-buffer": {
    title: "Write Large Exports Incrementally",
    intro: "A list of formatted lines and the joined string coexist during construction. Peak memory includes both representations.",
    keyPoints: [
      "Write each formatted record to a file-like sink as it is produced.",
      "If one string is required by the API, recognize that the final output size is unavoidable but the extra list is not."
    ],
    example: {
      code: `with open(output_path, "w") as output:\n    for entry in entries:\n        output.write(format_entry(entry) + "\\n")`,
      explanation: "Completed line strings can be released immediately instead of waiting beside the final export."
    },
    reviewLens: "Look for a full list of rendered strings followed immediately by join or writelines."
  },
  "space-full-decompression": {
    title: "Stream the Expanded Form",
    intro: "Compressed size is not the memory requirement. Calling read materializes the expanded archive, then splitting creates yet more objects.",
    keyPoints: [
      "Treat gzip.open as a streaming file and parse one line or bounded block at a time.",
      "Set limits for record size and decompressed volume to defend against unexpectedly high expansion."
    ],
    example: {
      code: `with gzip.open(path, "rt", encoding="utf-8") as source:\n    for line in source:\n        save(json.loads(line))`,
      explanation: "Decompression and JSON parsing progress incrementally rather than retaining the full expanded archive."
    },
    reviewLens: "At decompression boundaries, estimate expanded size and reject read() on production-scale inputs."
  },
  "space-group-all": {
    title: "Store the Aggregate, Not Every Member",
    intro: "Grouping events into lists retains one reference per event. If the output is only counts, those members are unnecessary state.",
    keyPoints: [
      "Update the smallest sufficient aggregate as each record arrives.",
      "Memory then grows with unique group keys, not total event count."
    ],
    example: {
      code: `counts = Counter()\nfor event in events:\n    counts[event.customer_id] += 1`,
      explanation: "Only one integer per customer is retained, regardless of how many events each customer has."
    },
    reviewLens: "Compare what grouped collections retain with what the return value actually uses."
  },
  "bonus-space": {
    title: "range Is a Compact Integer Sequence",
    intro: "range describes a progression without storing every integer. list(range(...)) eagerly allocates millions of references for a one-pass loop.",
    keyPoints: [
      "Iterate range directly when values are consumed sequentially.",
      "Materialize only when mutation or a concrete list API is genuinely required."
    ],
    example: {
      code: `for shard_id in range(10_000_000):\n    inspect_shard(shard_id)`,
      explanation: "The range object stays small while producing each integer on demand."
    },
    reviewLens: "Treat list(range(...)) as unnecessary unless the resulting list is mutated or stored for a clear reason."
  },
  "final-test-space-slice": {
    title: "A Slice Can Double Peak Memory",
    intro: "Slicing immutable bytes creates a new bytes object. The original multi-gigabyte payload remains live while its copied prefix is parsed.",
    keyPoints: [
      "Use memoryview for a read-only window when the parser accepts bytes-like objects.",
      "Peak memory counts simultaneous original and copied buffers, not just the smaller variable's name."
    ],
    example: {
      code: `payload_view = memoryview(payload)\nparse_header(payload_view[:header_size])`,
      explanation: "The header window shares the existing allocation instead of copying a large prefix."
    },
    reviewLens: "For every large slice, determine whether the type returns a copy or view and how long the source remains alive."
  },
  "final-test-space-gather": {
    title: "Bound Results as Well as Concurrency",
    intro: "gather returns only after every task completes and retains every result meanwhile. Large responses make that aggregate the memory bottleneck.",
    keyPoints: [
      "Limit the number of in-flight tasks and the number of completed results awaiting processing.",
      "Save or transform bounded batches before starting the next batch."
    ],
    example: {
      code: `for batch in batched(urls, 20):\n    responses = await asyncio.gather(*(fetch(url) for url in batch))\n    for response in responses:\n        await save(response)`,
      explanation: "At most one small batch of large responses is retained before processing."
    },
    reviewLens: "Estimate the total byte size of gather's result list, not only the number of concurrent sockets."
  },
  "concurrency-blocking-io": {
    title: "async def Does Not Make Blocking I/O Async",
    intro: "A synchronous HTTP call occupies the event-loop thread until it returns. During that wait, unrelated coroutines cannot make progress.",
    keyPoints: [
      "Use an asynchronous client whose network waits yield to the loop.",
      "When migration is unavoidable, isolate a blocking call with asyncio.to_thread and retain explicit timeouts."
    ],
    example: {
      code: `async def fetch(url):\n    response = await http_client.get(url, timeout=5)\n    return response.json()`,
      explanation: "The await yields while the socket waits, allowing the shared loop to schedule other work."
    },
    reviewLens: "Inside coroutines, identify synchronous network, file, database, and sleep calls that can block between awaits."
  },
  "concurrency-counter": {
    title: "Read-Modify-Write Must Be Atomic",
    intro: "Two workers can read the same count, each compute the same next count, and overwrite one another. Separate repository calls do not form one transaction.",
    keyPoints: [
      "Use a storage-native atomic increment or an update guarded by a version predicate.",
      "A process lock cannot protect the row from other processes or service instances."
    ],
    example: {
      code: `repository.execute(\n    "UPDATE usage SET count = count + 1 WHERE user_id = %s",\n    [user_id],\n)`,
      explanation: "The database computes the new value against the current row in one atomic statement."
    },
    reviewLens: "Mark read-calculate-write sequences on shared records and ask what prevents two readers seeing the same old state."
  },
  "concurrency-global": {
    title: "Request Identity Needs Request Scope",
    intro: "A mutable module global belongs to the process, not one coroutine. An await lets another request overwrite it before the first reads it again.",
    keyPoints: [
      "Pass identity explicitly or store it in a correctly managed request context.",
      "Cleanup in finally does not prevent overlap; isolation must exist during the request."
    ],
    example: {
      code: `async def handle(request):\n    user = await authenticate(request)\n    await audit_request(request, user)\n    return await render_dashboard(user)`,
      explanation: "The local reference stays bound to this invocation across awaits."
    },
    reviewLens: "Search globals and singletons for tenant, user, trace, locale, or authorization state written per request."
  },
  "concurrency-fanout": {
    title: "Bound Queued and Active Coroutines",
    intro: "Creating one task per input allocates all task state immediately. A semaphore can bound active I/O while still leaving an enormous scheduled backlog.",
    keyPoints: [
      "Use a fixed worker pool or bounded batches so pending work also has a ceiling.",
      "Choose the limit from dependency capacity and apply cancellation and error policy to each batch."
    ],
    example: {
      code: `for urls_batch in batched(urls, 100):\n    results = await asyncio.gather(\n        *(fetch(url) for url in urls_batch)\n    )\n    await store(results)`,
      explanation: "Only one hundred fetch coroutines and their results exist at a time."
    },
    reviewLens: "Count task objects created before the first result is consumed, not just operations inside a semaphore."
  },
  "concurrency-check-then-insert": {
    title: "Let Uniqueness Decide Atomically",
    intro: "An existence check and a later insert leave a race window. Two workers can both observe absence before either commits.",
    keyPoints: [
      "Enforce uniqueness in the database, where all writers meet.",
      "Use an atomic insert-if-absent operation or handle the unique-conflict result as the losing path."
    ],
    example: {
      code: `try:\n    repository.insert_once(key, value)\n    return True\nexcept UniqueViolation:\n    return False`,
      explanation: "The constraint serializes the decision; only one insert can win even across processes."
    },
    reviewLens: "Treat if not exists followed by create as racy unless both steps are one storage operation or transaction with proper locking."
  },
  "concurrency-blocking-sleep": {
    title: "Yield During Async Backoff",
    intro: "time.sleep suspends the event-loop thread itself. One retry delay can pause every request scheduled on that loop.",
    keyPoints: [
      "Use await asyncio.sleep so the current task pauses cooperatively.",
      "Keep the retry deadline and cancellation behavior intact while waiting."
    ],
    example: {
      code: `try:\n    return await client.fetch()\nexcept TransientError:\n    await asyncio.sleep(1)\n    return await client.fetch()`,
      explanation: "Other ready tasks run during the one-second delay."
    },
    reviewLens: "Within async functions, flag time.sleep and other blocking wait primitives immediately."
  },
  "concurrency-orphan-task": {
    title: "Every Task Needs an Owner",
    intro: "create_task detaches work from the caller's success, failure, and cancellation path. Its exception can go unobserved and process shutdown can discard it.",
    keyPoints: [
      "Await required side effects directly or place related work in a structured TaskGroup.",
      "For work that must outlive the request, enqueue it durably to a managed worker rather than relying on an in-memory task."
    ],
    example: {
      code: `async with asyncio.TaskGroup() as group:\n    group.create_task(repository.save(account))\n    group.create_task(audit.publish(account.id))`,
      explanation: "The scope waits for both operations and propagates failures instead of abandoning them."
    },
    reviewLens: "For each create_task, find who awaits it, records its failure, and cancels it during shutdown."
  },
  "concurrency-lock-order": {
    title: "Acquire Multiple Locks in One Global Order",
    intro: "Opposite transfers can each hold one account lock and wait for the other forever. The cycle disappears when every path orders locks identically.",
    keyPoints: [
      "Sort lock targets by a stable total key, such as account ID, before acquisition.",
      "Apply the rule across every code path that can hold more than one lock."
    ],
    example: {
      code: `first, second = sorted((source, target), key=lambda a: a.id)\nwith first.lock:\n    with second.lock:\n        move(source, target, amount)`,
      explanation: "A-to-B and B-to-A now request the same first lock, preventing circular wait."
    },
    reviewLens: "Inventory nested locks and compare acquisition order across reverse or sibling operations."
  },
  "concurrency-cancellation": {
    title: "Cancellation Is Control Flow, Not a Retry",
    intro: "Catching BaseException also catches asyncio cancellation. Continuing the loop makes shutdown and request deadlines ineffective.",
    keyPoints: [
      "Catch only the transient failures the loop can safely retry.",
      "If cancellation is caught for cleanup, re-raise it immediately after cleanup."
    ],
    example: {
      code: `try:\n    await poll_once()\nexcept asyncio.CancelledError:\n    await close_resources()\n    raise\nexcept TransientPollError:\n    await asyncio.sleep(1)`,
      explanation: "Operational failures retry, while cancellation still terminates the task."
    },
    reviewLens: "Inspect broad exception handlers around awaits and confirm they do not swallow cancellation."
  },
  "concurrency-cpu-event-loop": {
    title: "CPU Work Must Leave the Event-Loop Thread",
    intro: "Coroutine scheduling is cooperative and occurs at await points. A long synchronous computation monopolizes the loop until it returns.",
    keyPoints: [
      "Use a process pool for substantial Python CPU work; a thread may suit native code that releases the GIL.",
      "Bound executor concurrency so moving work does not create an unbounded CPU or memory queue."
    ],
    example: {
      code: `loop = asyncio.get_running_loop()\ndigest = await loop.run_in_executor(\n    process_pool, verify_digest, data\n)`,
      explanation: "The expensive calculation runs outside the event-loop process while the coroutine awaits its result."
    },
    reviewLens: "Find long loops, compression, cryptography, or parsing between awaits and estimate their worst-case duration."
  },
  "concurrency-thread-client": {
    title: "Verify Object Thread-Safety Before Sharing",
    intro: "A thread pool does not make the receiver safe. A client with mutable request state can mix headers, buffers, or responses across calls.",
    keyPoints: [
      "Follow the library's documented concurrency contract rather than assuming methods are independent.",
      "Prefer immutable/thread-safe clients or one isolated instance per worker when state is mutable."
    ],
    example: {
      code: `def fetch(url):\n    client = LegacyClient()\n    return client.fetch(url)\n\nwith ThreadPoolExecutor(8) as pool:\n    results = list(pool.map(fetch, urls))`,
      explanation: "Each concurrent call owns its client state, avoiding races inside the legacy object."
    },
    reviewLens: "When bound methods enter an executor, inspect mutable fields on the shared instance and its documentation."
  },
  "concurrency-read-modify-write": {
    title: "Lock the Whole State Transition",
    intro: "Protecting only the read does not protect the invariant. Another thread can read the same old value before either unlocked write occurs.",
    keyPoints: [
      "Keep read, calculation, and write in one critical section.",
      "Use an atomic counter primitive when it expresses the transition more directly."
    ],
    example: {
      code: `def increment(name):\n    with counters_lock:\n        counters[name] = counters.get(name, 0) + 1`,
      explanation: "No thread can observe and derive from the counter until the prior increment is stored."
    },
    reviewLens: "Draw the lock boundary and ensure every shared value used to compute the write remains protected until the write completes."
  },
  "bonus-concurrency": {
    title: "Keep Critical Sections Narrow",
    intro: "Holding a shared lock across remote I/O serializes every waiter for network-scale time. Fetch independent data before entering the lock.",
    keyPoints: [
      "Move slow work outside the lock when it does not require protected state.",
      "Revalidate any shared assumptions after acquiring the lock because state may have changed during the fetch."
    ],
    example: {
      code: `profile = await remote_profile(user_id)\nasync with cache_lock:\n    account = cache[user_id]\n    account.update(profile)`,
      explanation: "The lock covers only the shared lookup and mutation, not seconds of remote waiting."
    },
    reviewLens: "Any await inside a lock deserves a check of whether the awaited operation truly needs exclusive access."
  },
  "final-test-architecture-global": {
    title: "Process Globals Cannot Isolate Tenants",
    intro: "A global account slot is shared by every request in the worker. Overlap can make one tenant's report read another tenant's identity.",
    keyPoints: [
      "Carry account context as an argument through the call graph or use a request-scoped context variable correctly.",
      "A lock would serialize requests but still leaves hidden ambient state and fragile downstream coupling."
    ],
    example: {
      code: `def handle(request):\n    account = request.account\n    return build_report(account)`,
      explanation: "The dependency is explicit and belongs only to this invocation."
    },
    reviewLens: "Challenge any module variable assigned from request data, especially before an await or callback."
  },
  "final-test-concurrency-lock-order": {
    title: "Opposite Lock Order Creates a Cycle",
    intro: "If one path holds A waiting for B while another holds B waiting for A, neither can advance. Longer timeouts only delay detection.",
    keyPoints: [
      "Define one total ordering for resource locks and centralize acquisition logic.",
      "Test reverse-direction operations concurrently so both paths follow the same rule."
    ],
    example: {
      code: `locks = sorted((lock_a, lock_b), key=lambda lock: lock.resource_id)\nwith locks[0], locks[1]:\n    transfer()`,
      explanation: "Every caller competes for the same first resource instead of forming a circular wait."
    },
    reviewLens: "Compare nested lock order by resource identity, not by variable names that reverse between call sites."
  },
  "reliability-authorization": {
    title: "Authorize Before Touching Protected Data",
    intro: "A later 403 cannot undo an earlier read or log entry. Permission must guard every interaction with the restricted record.",
    keyPoints: [
      "Check access before fetching, transforming, logging, or checking existence of sensitive data.",
      "Log safe identifiers and the access decision, never the protected value itself."
    ],
    example: {
      code: `if not can_view_salary(request.user, employee_id):\n    return Response(status=403)\nrecord = salaries.get(employee_id)`,
      explanation: "Denied callers never cross the repository boundary for the salary record."
    },
    reviewLens: "Trace protected data from its first access, not merely from the final response statement."
  },
  "reliability-schema": {
    title: "Rename Distributed Fields Additively",
    intro: "Producer and consumer versions overlap in real deployments. Removing the old field immediately breaks lagging or rolled-back consumers.",
    keyPoints: [
      "Publish old and new forms during a measured compatibility window.",
      "Remove the old field only after consumer adoption and backlog traffic are verified."
    ],
    example: {
      code: `event = {\n    "customerId": customer.id,      # legacy\n    "customer_id": customer.id,     # new\n}`,
      explanation: "Both reader generations can process the same event while migration evidence accumulates."
    },
    reviewLens: "Draw a timeline containing old producers, new producers, old consumers, new consumers, retries, and queued messages."
  },
  "reliability-payment": {
    title: "A Timeout Does Not Mean No Side Effect",
    intro: "The provider may commit a charge and lose only the response. Blind retry then repeats a successful business operation.",
    keyPoints: [
      "Give every logical payment a stable idempotency key reused across all attempts.",
      "Persist operation state and reconcile ambiguous outcomes with the provider before inventing a new attempt."
    ],
    example: {
      code: `key = f"checkout:{order.id}"\ncharge = payments.charge(\n    amount=order.total, idempotency_key=key\n)`,
      explanation: "Repeated transport attempts identify one logical charge to the provider instead of creating new charges."
    },
    reviewLens: "At each retry of an external write, ask what happened if the request succeeded remotely but its response vanished."
  },
  "reliability-rollout": {
    title: "Turn a Global Launch into Bounded Learning",
    intro: "Correct code can still harm an unexpected cohort at scale. Staged exposure provides evidence while a fast rollback path still exists.",
    keyPoints: [
      "Use a feature gate and increase traffic through small, named stages.",
      "Predefine user and system guardrails, an owner, and an exercised rollback action."
    ],
    example: {
      code: `if rollout.enabled_for(user):\n    return new_ranker.rank(user, items)\nreturn current_ranker.rank(user, items)`,
      explanation: "Exposure can be targeted and reversed independently of a code deployment."
    },
    reviewLens: "Before a high-impact switch, require the first cohort, promotion signals, stop thresholds, and rollback command."
  },
  "reliability-dual-write": {
    title: "Coordinate Database State and Events Durably",
    intro: "A database and broker commit independently. A crash between them can save the order without ever publishing its required event.",
    keyPoints: [
      "Write the domain change and an outbox record in the same database transaction.",
      "Publish from the outbox with retry and idempotent consumption, then mark delivery progress."
    ],
    example: {
      code: `event = OrderConfirmed(\n    event_id=f"order:{order_id}:confirmed",\n    order_id=order_id,\n)\nwith repository.transaction():\n    orders.confirm(order_id)\n    outbox.add(event)`,
      explanation: "Either both durable records commit or neither does; the stable event identity also lets retries be deduplicated."
    },
    reviewLens: "List every commit boundary in a multi-system write and examine process death immediately after each one."
  },
  "reliability-timeout-budget": {
    title: "Child Calls Need Only Part of the Deadline",
    intro: "Giving a dependency the full request deadline leaves no time to fall back, serialize, or deliver a response after it returns slowly.",
    keyPoints: [
      "Propagate a shrinking remaining-time budget rather than copying the original timeout.",
      "Reserve explicit margin for downstream stages and stop starting work when the budget is exhausted."
    ],
    example: {
      code: `remaining = deadline.remaining()\nif remaining <= RESPONSE_MARGIN:\n    return fallback()\nresult = await fetch(timeout=remaining - RESPONSE_MARGIN)`,
      explanation: "The dependency cannot consume time reserved for constructing a controlled response."
    },
    reviewLens: "Add the worst-case timeouts along a request path and compare their use with the end-to-end deadline."
  },
  "reliability-retry-storm": {
    title: "Retries Are Coordinated Load",
    intro: "Identical exponential delays synchronize instances after a shared outage. The recovering provider receives another fleet-wide spike at each boundary.",
    keyPoints: [
      "Randomize backoff with jitter so retries spread across time.",
      "Cap attempts with a retry budget and stop when the caller's remaining deadline cannot fit another attempt."
    ],
    example: {
      code: `for attempt in range(3):\n    delay = random.uniform(0, min(8, 2 ** attempt))\n    if delay >= deadline.remaining():\n        break\n    await asyncio.sleep(delay)`,
      explanation: "Instances choose different retry instants and abandon work that cannot finish within the request budget."
    },
    reviewLens: "Evaluate retry policy at fleet scale: trigger correlation, aggregate extra traffic, jitter, budget, and deadline."
  },
  "reliability-canary-average": {
    title: "Averages Hide Tails and Cohorts",
    intro: "A fleet-wide average can stay healthy while a small tenant segment fails completely. Canary evidence must cover distributions and user outcomes.",
    keyPoints: [
      "Gate on error rate, tail latency, saturation, and business outcomes, not one mean.",
      "Break metrics down by important tenant, request, region, and device segments."
    ],
    example: {
      code: `if canary.error_rate > 0.01 or canary.p99_ms > 500:\n    rollout.rollback()\nelif canary.segment("large_tenant").healthy:\n    rollout.promote()`,
      explanation: "Promotion requires both overall guardrails and health for the cohort most likely to be hidden by aggregation."
    },
    reviewLens: "Ask which rare failure or small cohort could disappear inside every proposed rollout metric."
  },
  "reliability-flag-removal": {
    title: "Full Exposure Is Not Full Observation",
    intro: "Reaching 100% traffic starts the final evidence window; it does not finish it. Delayed settlement can reveal defects after the rollback branch is deleted.",
    keyPoints: [
      "Keep the tested rollback path through the longest meaningful business outcome window.",
      "Remove the flag in a later cleanup release with explicit exit evidence and ownership."
    ],
    example: {
      code: `price = calculate_v2(order) if flags.v2 else calculate_v1(order)\n# Remove v1 only after 24-hour settlement guardrails pass.`,
      explanation: "Operators retain an immediate rollback until delayed invoice outcomes have been measured."
    },
    reviewLens: "Compare flag cleanup timing with asynchronous jobs, returns, billing, and other delayed effects of the change."
  },
  "reliability-required-field": {
    title: "Readers Must Tolerate the Transition",
    intro: "Upgraded consumers still receive backlog items and events from old producers. A newly required field rejects valid previous-version data.",
    keyPoints: [
      "Introduce the field as optional or safely defaulted and deploy tolerant readers first.",
      "Measure old-shape traffic before tightening validation in a later version."
    ],
    example: {
      code: `class OrderEvent(BaseModel):\n    order_id: str\n    region: str | None = None`,
      explanation: "The transitional reader accepts both shapes while writers gradually adopt region."
    },
    reviewLens: "For every required schema addition, test old payloads, queued payloads, and rollback versions."
  },
  "reliability-secret-logging": {
    title: "Logs Should Exclude Secrets by Construction",
    intro: "Open-ended headers contain bearer tokens, cookies, and private identifiers. Central logging turns those values into broadly replicated credentials.",
    keyPoints: [
      "Allowlist the small set of diagnostic fields known to be safe.",
      "Do not rely on log level, short retention, or after-the-fact redaction as the primary boundary."
    ],
    example: {
      code: `logger.info(\n    "outbound request",\n    extra={"method": request.method, "host": request.url.host},\n)`,
      explanation: "Only intentional metadata reaches logs; Authorization and Cookie never enter the logging path."
    },
    reviewLens: "Inspect %r logging of requests, headers, configuration, exceptions, and payloads for reusable secrets."
  },
  "reliability-migration-resume": {
    title: "Long Backfills Need Durable Progress",
    intro: "A live iterator is not a checkpoint. Process death near completion can restart the entire scan and repeat hours of writes.",
    keyPoints: [
      "Process stable, bounded batches in deterministic key order and persist the last completed key.",
      "Make each transformation idempotent and expose progress, failures, pause, and retry controls."
    ],
    example: {
      code: `for batch in users.after(checkpoint.load(), limit=1000):\n    normalize_batch(batch)\n    checkpoint.store(batch[-1].id)`,
      explanation: "A restarted worker resumes after the last fully completed batch instead of beginning at row one."
    },
    reviewLens: "Simulate a crash at 90% and ask how the job resumes, detects partial work, and reports skipped records."
  },
  "bonus-reliability": {
    title: "Expand Before You Contract",
    intro: "Old application instances and new ones coexist during deployment. Dropping the old column first makes the mixed-version window fail immediately.",
    keyPoints: [
      "Add and backfill the new schema while old reads remain valid.",
      "Migrate and verify every reader and writer before a separate destructive removal."
    ],
    example: {
      code: `# release 1: add preferred_name; dual write and backfill\n# release 2: read preferred_name; verify old reads are zero\n# release 3: drop display_name`,
      explanation: "Every release remains compatible with its neighboring application versions and has a recovery path."
    },
    reviewLens: "Reject destructive migration steps whose evidence depends on all application instances changing simultaneously."
  },
  "final-test-reliability-schema": {
    title: "Required Fields Need an Adoption Phase",
    intro: "Independent producers and queued events guarantee mixed schemas. Enforcement must follow adoption, not attempt to create it.",
    keyPoints: [
      "Deploy a tolerant reader before writers begin sending the additive field.",
      "Track missing-field volume to prove backlog and producer migration are complete before requiring it."
    ],
    example: {
      code: `if event.region is None:\n    metrics.increment("event.region_missing")\n    return route_legacy(event)\nreturn route_by_region(event)`,
      explanation: "The reader handles both versions explicitly and records evidence for retiring the legacy path."
    },
    reviewLens: "Demand compatibility tests for old and new event shapes plus a measurable condition for tightening validation."
  },
  "final-test-reliability-secrets": {
    title: "Diagnostic Convenience Must Not Copy Credentials",
    intro: "Logging an entire header mapping makes every new header loggable by default. A future credential can leak without changing this code.",
    keyPoints: [
      "Select safe metadata explicitly instead of maintaining a denylist of secret names.",
      "Treat centralized logs as a separate, broadly accessible data store with its own retention."
    ],
    example: {
      code: `safe = {\n    "request_id": request.headers.get("X-Request-ID"),\n    "method": request.method,\n}\nlogger.info("request", extra=safe)`,
      explanation: "Only reviewed fields are copied; unknown and sensitive headers remain outside the log record."
    },
    reviewLens: "Prefer explicit safe-field construction whenever code logs mappings supplied by clients or SDKs."
  }
};
