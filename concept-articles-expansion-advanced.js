export const CONCEPT_ARTICLES_EXPANSION_ADVANCED = {
  "time-fibonacci-recompute": {
    title: "Overlapping recursion multiplies work",
    intro: "A small recursive definition can hide an exponential call tree when multiple branches repeatedly solve the same state.",
    keyPoints: [
      "Count unique states and total calls separately before accepting a recursive complexity claim.",
      "Memoization trades O(n) storage for O(n) work; iteration can keep only the last states."
    ],
    example: {
      code: "def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a",
      explanation: "The loop computes each recurrence state once and retains only two values, avoiding both repeated branches and a deep call stack."
    },
    reviewLens: "Ask for the maximum input, a stated bound, and evidence that repeated states are cached or removed before approving the elegant-looking recursion."
  },
  "time-sum-list-flatten": {
    title: "List summation is repeated copying",
    intro: "Using sum to flatten lists looks concise, but each concatenation allocates a new accumulator and recopies its existing prefix.",
    keyPoints: [
      "Total work depends on bytes or elements recopied, not only on the number of pages.",
      "Use extend for one materialized result or chain when the consumer can remain lazy."
    ],
    example: {
      code: "def flatten(groups):\n    result = []\n    for group in groups:\n        result.extend(group)\n    return result",
      explanation: "Each input element is appended to the destination once, so the total work is linear in the flattened output size."
    },
    reviewLens: "Look for + or sum around growing immutable or list-like accumulators, then ask whether the downstream actually requires a complete collection."
  },
  "time-front-insert-reverse": {
    title: "Front insertion is not a cheap append",
    intro: "Python lists are contiguous arrays, so inserting at index zero shifts every element that is already present.",
    keyPoints: [
      "One front insert is O(n); repeating it while a list grows creates O(n squared) work.",
      "Append and reverse once when the output is simply the input in reverse order."
    ],
    example: {
      code: "def reverse_copy(values):\n    result = list(values)\n    result.reverse()\n    return result",
      explanation: "Materialization and reversal each touch the elements a bounded number of times, producing a predictable linear operation."
    },
    reviewLens: "Map every repeated list operation to its cost, especially insert(0), pop(0), remove, and membership, before reasoning from the loop count alone."
  },
  "time-frequency-count-loop": {
    title: "Counting inside iteration hides a nested scan",
    intro: "List.count traverses the full list, so calling it once for every distinct value can turn a one-line comprehension quadratic.",
    keyPoints: [
      "Multiply the number of outer iterations by the cost of the operation inside them.",
      "A frequency table computes every count together in one pass over the input."
    ],
    example: {
      code: "from collections import Counter\n\ndef frequencies(values):\n    return Counter(values)",
      explanation: "Counter updates one dictionary entry per value, making expected time linear while clearly expressing the aggregation contract."
    },
    reviewLens: "Search comprehensions and loops for count, index, min, max, or any and challenge them when the searched collection grows independently."
  },
  "time-selection-sort-loop": {
    title: "Custom sorting needs a complexity case",
    intro: "Repeatedly finding and removing the smallest list item implements selection sort with Python-level quadratic scans and shifts.",
    keyPoints: [
      "Both min and remove are linear on a list, and they repeat for every output item.",
      "Built-in sorted supplies mature O(n log n) behavior and makes ordering intent explicit."
    ],
    example: {
      code: "def by_balance(rows):\n    return sorted(rows, key=lambda row: row.balance)",
      explanation: "The key function is evaluated once per row, and Python's optimized sort avoids repeated suffix scans."
    },
    reviewLens: "Ask why standard sorting or a heap is insufficient, what input size is expected, and which repeated operations justify the claimed bound."
  },
  "time-keyed-join-nested": {
    title: "Index one side of a keyed join",
    intro: "Scanning an entire collection for each record in another collection multiplies their sizes even when a stable unique key exists.",
    keyPoints: [
      "A dictionary changes repeated linear searches into expected constant-time keyed lookups.",
      "The review must also define duplicate keys, missing keys, and the memory cost of the index."
    ],
    example: {
      code: "owner_by_id = {owner.id: owner for owner in owners}\nrows = [(p, owner_by_id[p.owner_id]) for p in projects]",
      explanation: "Building the index and joining now require work proportional to the two input collections rather than their Cartesian product."
    },
    reviewLens: "When nested loops compare IDs, check whether one side is uniquely keyed and stable enough to index once at the correct ownership boundary."
  },
  "time-offset-pagination": {
    title: "Keyset pagination creates a stable boundary",
    intro: "Deep offsets cost more because the database still walks discarded rows, and concurrent writes can move records between numeric pages.",
    keyPoints: [
      "Continue after a unique indexed key instead of counting how many mutable rows came before.",
      "Persist the key only after output succeeds so retries have an explicit durable checkpoint."
    ],
    example: {
      code: "rows = db.fetch_after(last_id, limit=1000)\nif rows:\n    write(rows)\n    save_checkpoint(rows[-1].id)",
      explanation: "The final ID identifies a record boundary that remains meaningful after inserts and lets each page use the index."
    },
    reviewLens: "Require ordering, snapshot semantics, deletion behavior, and checkpoint timing; pagination correctness cannot be inferred from a tidy while loop."
  },
  "time-repeated-min-window": {
    title: "A scheduler is a priority queue",
    intro: "Repeatedly selecting the smallest item from an unordered list rescans pending work and makes dispatch quadratic.",
    keyPoints: [
      "Heaps support minimum extraction and insertion in logarithmic time after linear construction.",
      "Include a stable tie-breaker because equal priorities otherwise make object comparison observable."
    ],
    example: {
      code: "items = [(job.deadline, job.id, job) for job in jobs]\nheapq.heapify(items)\n_, _, job = heapq.heappop(items)",
      explanation: "The tuple orders by deadline and stable ID while the heap avoids scanning every remaining job for each dispatch."
    },
    reviewLens: "List the workload's repeated operations—insert, peek, remove, update—then select a structure whose bounds match those operations and traffic rates."
  },
  "space-dense-adjacency": {
    title: "Sparse graphs need sparse storage",
    intro: "A dense V-by-V matrix allocates for every possible relationship even when each vertex has only a handful of real edges.",
    keyPoints: [
      "Adjacency sets use O(V + E) space and preserve efficient neighbor traversal and membership.",
      "Python reference and container overhead must be included in any concrete matrix capacity estimate."
    ],
    example: {
      code: "graph = defaultdict(set)\nfor source, target in edges:\n    graph[source].add(target)",
      explanation: "Only observed edges allocate set entries, so memory grows with the topology rather than every possible service pair."
    },
    reviewLens: "Ask for vertex count, edge density, required queries, and a byte estimate before accepting an apparently simple matrix representation."
  },
  "space-retry-closure-capture": {
    title: "Closures extend object lifetimes",
    intro: "A callback retains everything reachable through its captured values until the scheduler runs or discards that callback.",
    keyPoints: [
      "Correct default-argument binding can still pin a large decoded payload for the whole delay.",
      "Queue compact durable identifiers and reload data within a bounded execution window."
    ],
    example: {
      code: "request_id = persist(request)\nscheduler.later(60, send_persisted, request_id)",
      explanation: "The delayed task owns only a small identifier while durable storage owns payload lifetime and retry recovery."
    },
    reviewLens: "Inspect closures, task context, and callbacks transitively, then multiply retained bytes by worst-case backlog rather than average scheduled delay."
  },
  "space-response-body-retention": {
    title: "Project responses before aggregating",
    intro: "Keeping response objects commonly keeps body buffers and connection state alive even when the final report needs only a few fields.",
    keyPoints: [
      "Extract the minimal metric and close each response as soon as its evidence is consumed.",
      "Bound in-flight requests so peak memory follows concurrency instead of endpoint count."
    ],
    example: {
      code: "with client.get(url) as response:\n    summary.add(response.status_code, response.elapsed)",
      explanation: "The response body becomes releasable after one endpoint while the accumulator remains small across the complete sweep."
    },
    reviewLens: "Trace what a container keeps reachable, not merely the container's own size, and challenge full-object retention in fan-out aggregation."
  },
  "space-json-double-buffer": {
    title: "Representations overlap at peak memory",
    intro: "Encoding a complete JSON string creates a second complete byte representation while the original object graph is still live.",
    keyPoints: [
      "Peak memory includes source objects, Unicode text, encoded bytes, and any compression buffers.",
      "Incremental encoders need a chunk-aware destination and backpressure to remain truly bounded."
    ],
    example: {
      code: "for text in json.JSONEncoder().iterencode(records):\n    uploader.write(text.encode(\"utf-8\"))",
      explanation: "Only a bounded encoded fragment must coexist with the source while the multipart writer advances."
    },
    reviewLens: "At every serialization boundary, inventory simultaneously live forms and verify that the next API accepts streaming rather than forcing reassembly."
  },
  "space-copy-on-write-mutation": {
    title: "Pre-fork sharing depends on immutability",
    intro: "Workers initially share physical pages, but post-fork writes can copy those pages into every process and multiply resident memory.",
    keyPoints: [
      "Keep large preloaded structures immutable and place worker-specific caches in separate bounded objects.",
      "Measure proportional set size under warm traffic; one-process object size does not prove sharing."
    ],
    example: {
      code: "MODEL = load_immutable_model()\n\ndef worker_started():\n    return BoundedCache(max_entries=10_000)",
      explanation: "The model remains shareable while each worker owns only the deliberately sized mutable cache."
    },
    reviewLens: "Review initialization order, hidden model caches, and warm-up mutations, then validate the process topology with RSS and PSS evidence."
  },
  "space-bytes-concatenation-peak": {
    title: "Streaming must remain end to end",
    intro: "Appending to immutable bytes allocates a new object and copies the complete prefix for every incoming chunk.",
    keyPoints: [
      "Repeated bytes concatenation creates quadratic copy work and temporary old-plus-new memory peaks.",
      "Forward chunks directly, or use a bounded spool only when seekable complete input is required."
    ],
    example: {
      code: "for chunk in client.stream(url):\n    consumer.write(chunk)",
      explanation: "Backpressure can now flow from the consumer to the source while peak memory stays near the configured chunk window."
    },
    reviewLens: "Follow the payload through every layer and flag any helper that silently turns a streaming source back into one giant object."
  },
  "space-pairwise-distance-map": {
    title: "Reduce candidates without retaining the cross product",
    intro: "A pairwise dictionary materializes P times W distances even though the output retains only one warehouse for each point.",
    keyPoints: [
      "Stream a running minimum when computation is acceptable but full retention is unnecessary.",
      "Use a spatial index when the Cartesian computation itself also exceeds the latency budget."
    ],
    example: {
      code: "index = SpatialIndex(warehouses)\nnearest = {point.id: index.nearest(point) for point in points}",
      explanation: "The index prunes candidates and the output stores only the one required match per delivery point."
    },
    reviewLens: "Compare intermediate and result cardinalities; pairwise structures need a concrete query requirement and capacity proof, not convenience."
  },
  "space-deepcopy-history": {
    title: "Rollback should use checkpoints and deltas",
    intro: "Deep-copying growing state before every step multiplies memory while keeping recovery evidence only inside one vulnerable process.",
    keyPoints: [
      "Record compact reversible deltas and periodically persist a complete checkpoint for bounded replay.",
      "Recovery design must survive process loss, not only an exception caught in the current loop."
    ],
    example: {
      code: "journal.append(step.inverse_for(state))\nstep.apply(state)\nif index % 100 == 0:\n    journal.checkpoint(state)",
      explanation: "Deltas preserve fine-grained rollback while durable periodic snapshots bound reconstruction work and in-memory history."
    },
    reviewLens: "Ask for rollback granularity, retention, storage durability, and replay limits before accepting snapshots as a recovery strategy."
  },
  "concurrency-semaphore-leak": {
    title: "Permits need structured release",
    intro: "A semaphore permit is owned until released, so exceptions and cancellation between acquire and release can permanently shrink capacity.",
    keyPoints: [
      "Async context managers pair acquisition with cleanup across every coroutine exit path.",
      "Cancellation tests are essential because cancellation is delivered precisely at await boundaries."
    ],
    example: {
      code: "async def fetch(url, semaphore):\n    async with semaphore:\n        return await client.get(url)",
      explanation: "The context manager releases the permit whether the request succeeds, raises, times out, or is cancelled."
    },
    reviewLens: "Trace every lock, permit, and pool checkout through success and exceptional exits; one leaked unit can become a full incident over time."
  },
  "concurrency-condition-if": {
    title: "Notifications require predicate rechecks",
    intro: "A condition notification means shared state may have changed; it does not reserve that state for any particular waiter.",
    keyPoints: [
      "Another consumer may take the item before a woken task reacquires the condition lock.",
      "Wait in a loop or use wait_for so the guarded predicate is checked again under the lock."
    ],
    example: {
      code: "async with condition:\n    await condition.wait_for(lambda: bool(queue))\n    return queue.popleft()",
      explanation: "The predicate and removal are evaluated while holding the same condition lock, closing the wake-up race."
    },
    reviewLens: "For condition variables, identify the exact predicate, its protecting lock, and every operation that can make it false after notification."
  },
  "concurrency-optimistic-version": {
    title: "Make lost updates detectable",
    intro: "Two workers can read one version, calculate different new values, and silently let the later unconditional write erase the first.",
    keyPoints: [
      "Use an atomic database expression when the state transition can be expressed entirely at the owner.",
      "Otherwise compare a version and treat zero updated rows as a conflict that needs policy."
    ],
    example: {
      code: "db.execute(\n    \"UPDATE account SET balance = balance + ? WHERE id = ?\",\n    amount, account_id,\n)",
      explanation: "The database applies each addition to the current row value inside its concurrency-control boundary."
    },
    reviewLens: "Ask which system serializes the invariant and test two real transactions; a Python lock proves nothing across processes or hosts."
  },
  "concurrency-lock-fencing": {
    title: "A lease is not permanent authority",
    intro: "A paused lease holder can resume after expiry while a newer holder is active, leaving two workers that both believe they may write.",
    keyPoints: [
      "Monotonic fencing tokens let the protected store reject operations from an older lease holder.",
      "Release and renewal must verify ownership; a longer TTL only changes probability, not safety."
    ],
    example: {
      code: "token = lock.acquire_with_fencing(\"job\")\nstore.write_if_newer(result, fencing_token=token)",
      explanation: "Authority is checked where the side effect occurs, so a stale worker cannot overwrite a newer owner's result."
    },
    reviewLens: "Inject pauses beyond lease expiry and network partitions, then verify stale writes are rejected rather than trusting lock acquisition logs."
  },
  "concurrency-result-order": {
    title: "Concurrent completion is not input order",
    intro: "Tasks finish according to dependency latency, so appending shared results can violate positional contracts without corrupting the list itself.",
    keyPoints: [
      "Preserve a stable key or index across fan-out instead of relying on completion timing.",
      "Asyncio gather returns values in awaitable input order even when execution finishes differently."
    ],
    example: {
      code: "results = await asyncio.gather(\n    *(fetch(item) for item in items)\n)",
      explanation: "Tasks remain concurrent while gather associates each returned slot with the corresponding input awaitable."
    },
    reviewLens: "Force response delays into reverse order and verify identity, ordering, partial failure, and duplicate-input behavior at the API boundary."
  },
  "concurrency-connection-across-await": {
    title: "Narrow scarce-resource lifetimes",
    intro: "Holding a database connection while awaiting an unrelated service lets that service's latency consume the entire database pool.",
    keyPoints: [
      "Release scarce resources before independent waits, then reacquire only for the next required operation.",
      "Revalidate mutable state with a version because it may change while no connection is held."
    ],
    example: {
      code: "account, version = await load_account(event.account_id)\nverdict = await score(account)\nawait save_if_version(event.id, verdict, version)",
      explanation: "The remote wait owns no database connection, while the guarded final write detects intervening state changes."
    },
    reviewLens: "Draw a resource timeline across awaits and calculate pool occupancy under slow dependencies, not only under normal request latency."
  },
  "concurrency-stale-event-overwrite": {
    title: "Enforce monotonic event versions at storage",
    intro: "Retries and multiple consumers can complete successive state events out of order even when producers emitted them correctly.",
    keyPoints: [
      "Carry a source version or sequence with each event and persist the latest accepted version.",
      "Condition the write on a newer version so stale delivery becomes an idempotent no-op."
    ],
    example: {
      code: "store.put_if_newer(\n    event.key, transformed, version=event.version\n)",
      explanation: "The durable state owner rejects an older completion regardless of worker scheduling, retries, or partition rebalancing."
    },
    reviewLens: "Do not accept local sorting as a global guarantee; test delayed older events after newer writes and observe explicit stale-drop metrics."
  },
  "concurrency-lazy-singleton": {
    title: "Lazy publication needs synchronization",
    intro: "Check-then-create spans several bytecode operations, and constructors may release the GIL while performing I/O or extension work.",
    keyPoints: [
      "Initialize side-effecting clients before worker threads when deterministic startup is practical.",
      "Otherwise lock creation and publish only a fully initialized object after a second check."
    ],
    example: {
      code: "with client_lock:\n    if client is None:\n        client = MetricsClient()",
      explanation: "Only one thread performs construction, preventing duplicate exporters and background threads from escaping."
    },
    reviewLens: "Audit constructor side effects and run concurrent first-call tests; the GIL is not a substitute for a publication design."
  },
  "reliability-liveness-readiness": {
    title: "Liveness and readiness drive different actions",
    intro: "Liveness may restart a process; readiness removes it from traffic, so one combined dependency check can turn an outage into restart churn.",
    keyPoints: [
      "Liveness should answer whether restarting this process is likely to repair its local state.",
      "Readiness may include critical dependencies, startup state, drain state, and recovery hysteresis."
    ],
    example: {
      code: "def live():\n    return {\"ok\": True}, 200\n\ndef ready():\n    return ({\"ready\": True}, 200) if database.ok() else ({\"ready\": False}, 503)",
      explanation: "A database failover stops new traffic without needlessly replacing healthy application processes across the fleet."
    },
    reviewLens: "For every probe failure, name the control-plane action it triggers and simulate a shared dependency outage before rollout."
  },
  "reliability-poison-message": {
    title: "Retries need a terminal state",
    intro: "An invalid message will not heal with time, so unlimited requeue can consume capacity, block ordered work, and erase accountability.",
    keyPoints: [
      "Classify transient and permanent failures, and apply bounded backoff only where recovery is plausible.",
      "Dead-letter payload, error class, attempts, and correlation data with an owned replay procedure."
    ],
    example: {
      code: "try:\n    handle(message)\nexcept TransientError:\n    queue.retry(message, max_attempts=5)\nexcept Exception as error:\n    queue.dead_letter(message, error=error)",
      explanation: "Recoverable failures get controlled retries while poison data reaches a durable, diagnosable terminal workflow."
    },
    reviewLens: "Ask what happens on attempt N+1, how later partition work advances, who receives the alert, and how replay remains idempotent."
  },
  "reliability-graceful-drain": {
    title: "Shutdown is a delivery protocol",
    intro: "A worker must stop intake, resolve accepted work, and exit within the platform deadline rather than cancelling everything at once.",
    keyPoints: [
      "Drain completed work and explicitly release or checkpoint tasks that cannot finish in time.",
      "Align the grace period with queue visibility, load-balancer removal, and side-effect idempotency."
    ],
    example: {
      code: "await worker.stop_accepting()\nunfinished = await worker.drain(timeout=25)\nawait worker.requeue(unfinished)",
      explanation: "The sequence prevents new ownership, uses the available grace window, and returns unresolved work before process exit."
    },
    reviewLens: "Terminate the process at each external side-effect boundary and verify acknowledged, requeued, and duplicate outcomes rather than only clean shutdown."
  },
  "reliability-wall-clock-duration": {
    title: "Use monotonic time for elapsed budgets",
    intro: "Civil clocks can jump under NTP or administrative correction, making wall-time subtraction unsuitable for local timeout and duration decisions.",
    keyPoints: [
      "Monotonic clocks advance consistently during a process and cannot move backward after correction.",
      "Wall-clock timestamps remain appropriate for logs and cross-system events, with explicit timezone semantics."
    ],
    example: {
      code: "started = time.monotonic()\nresult = operation()\nelapsed = time.monotonic() - started",
      explanation: "The measured interval remains meaningful even when the host's displayed date and time are adjusted during the call."
    },
    reviewLens: "Separate timestamp and duration types in names and interfaces, then verify downstream timeout budgets use the same monotonic domain."
  },
  "reliability-ephemeral-receipt": {
    title: "Acknowledgement must follow durable effect",
    intro: "A successful local write is not a durable business outcome when autoscaling or rescheduling can erase the container filesystem.",
    keyPoints: [
      "Name the durable system of record and complete its write before removing the source message.",
      "Use an idempotent message key because a crash between write and acknowledgment causes redelivery."
    ],
    example: {
      code: "store.put_if_absent(message.id, message.body)\nqueue.ack(message)",
      explanation: "Redelivery safely repeats the durable write, while acknowledgement occurs only after the receipt can survive this process."
    },
    reviewLens: "Inject a process loss before and after each line and verify there is neither data loss nor an uncontrolled duplicate effect."
  },
  "reliability-empty-fallback": {
    title: "Fallback values carry business meaning",
    intro: "Returning an empty collection on dependency failure can assert that no records exist, even though the system actually lacks evidence.",
    keyPoints: [
      "Represent unavailable, stale, and current results distinctly so callers can make explicit safety choices.",
      "Choose fail-open or fail-closed from domain risk and measure every degraded response separately."
    ],
    example: {
      code: "try:\n    return Result.current(client.fetch())\nexcept ServiceError:\n    return Result.unavailable(cached=cache.last_known())",
      explanation: "The caller receives uncertainty and optional stale evidence instead of a false authoritative empty answer."
    },
    reviewLens: "Translate a fallback into the business fact it asserts, then ask who is harmed when that assertion is wrong during an outage."
  },
  "reliability-config-last-known-good": {
    title: "Validate before activating dynamic configuration",
    intro: "Fetching and parsing the latest value on every request makes an independent configuration publish part of the serving critical path.",
    keyPoints: [
      "Validate schema and semantics on a candidate, then atomically swap an immutable serving snapshot.",
      "Retain the last-known-good version, record rejection, and support staged exposure and rollback."
    ],
    example: {
      code: "candidate = Policy.parse(raw)\ncandidate.validate()\nactive_policy = VersionedPolicy(version, candidate)",
      explanation: "Only a validated complete object becomes visible, while failed candidates leave the existing serving policy untouched."
    },
    reviewLens: "Treat config as deployment: require versions, validation, blast-radius controls, rejection metrics, and a practiced rollback path."
  },
  "reliability-delete-after-archive": {
    title: "Destruction follows verified transition",
    intro: "Finally executes regardless of upload outcome, so it cannot safely encode the business precondition that archival succeeded durably.",
    keyPoints: [
      "Use an idempotent archive key and verify existence or checksum before marking the source eligible for deletion.",
      "Persist transition state so a reconciler can resolve ambiguous upload timeouts without losing the source."
    ],
    example: {
      code: "archive.put_if_absent(record.id, payload)\narchive.verify(record.id, checksum(payload))\ndatabase.delete_if_archived(record.id)",
      explanation: "Retries converge on one archive object, and source deletion occurs only after positive durable verification."
    },
    reviewLens: "For every destructive line, identify its durable evidence, conditional guard, retry behavior, and recovery process after an ambiguous response."
  }
};
