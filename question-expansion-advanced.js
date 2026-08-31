function wrong(text, feedback) {
  return { text, feedback };
}

export const QUESTION_EXPANSION_ADVANCED = {
  7: [
    {
      id: "time-fibonacci-recompute",
      title: "A forecast recomputes the same branches",
      context: "The planning service evaluates this helper for horizons up to 45 during every regional capacity refresh.",
      code: "def forecast_weight(month):\n    if month < 2:\n        return month\n    return forecast_weight(month - 1) + forecast_weight(month - 2)",
      question: "Which review best addresses the production scaling risk?",
      hint: "Draw the calls for month 5 and count how often month 2 is solved.",
      answer: "The recursion repeats overlapping subproblems exponentially. Use an iterative recurrence or cache each month so a horizon of n takes O(n) time.",
      distractors: [
        wrong("Raise Python's recursion limit before the refresh, because the main risk is that a horizon of 45 exhausts the interpreter stack.", "The call depth is only linear in the horizon and 45 is far below Python's normal limit; repeated branches, not stack depth, create the dominant cost."),
        wrong("Run each recursive branch in a separate thread so the two month calculations can proceed concurrently on every worker.", "Thread creation multiplies overhead and does not remove duplicate subproblems; Python threads also do not make CPU-bound bytecode scale this way."),
        wrong("Replace both recursive calls with generator expressions so intermediate forecast values are produced lazily rather than stored.", "Laziness does not change the branching recurrence or stop the same months from being recomputed many times.")
      ],
      correctIndex: 0,
      explanation: "The call tree has overlapping branches, so work grows exponentially even though only n distinct month values exist. Iteration or memoization computes each value once.",
      principle: "When recursion branches over smaller versions of the same state, count distinct states separately from total calls. If many calls solve the same state, require memoization or an iterative dynamic program and state the resulting time and memory bounds before approving production scale.",
      correctedCode: "def forecast_weight(month):\n    previous, current = 0, 1\n    for _ in range(month):\n        previous, current = current, previous + current\n    return previous"
    },
    {
      id: "time-sum-list-flatten",
      title: "Flattening repeatedly copies the prefix",
      context: "A reporting job combines thousands of already-loaded pages, each containing up to one hundred row identifiers.",
      code: "def flatten_pages(pages):\n    return sum(pages, [])",
      question: "What performance review is most accurate?",
      hint: "For every addition, ask how much of the accumulated list is copied again.",
      answer: "List addition copies the growing prefix on every step, making flattening quadratic in total rows. Extend one list or use itertools.chain for linear work.",
      distractors: [
        wrong("The main issue is that sum can reorder rows between pages, so sort the result by identifier after flattening to restore determinism.", "List addition preserves page order and row order; sorting adds cost while leaving the repeated-copying problem intact."),
        wrong("Convert each page to a tuple before calling sum, because immutable containers let Python concatenate the pages without copying prior values, even when source tuples never change.", "Tuple concatenation also creates a new tuple and recopies the accumulated prefix on each step, so the same growth pattern remains."),
        wrong("Wrap pages in list before summing so the iterable is materialized once and sum can calculate the final output size in advance.", "Materializing the outer iterable does not make sum preallocate the flattened result; every list addition still copies accumulated rows.")
      ],
      correctIndex: 1,
      explanation: "Using an empty list as sum's start performs repeated concatenation. As the accumulator grows, earlier elements are copied again and again.",
      principle: "Review repeated concatenation by counting how often previously produced data is copied, not only how many input elements exist. For flattening, prefer a single growing destination with extend or a lazy chain, and call out whether the consumer truly needs a materialized list.",
      correctedCode: "def flatten_pages(pages):\n    rows = []\n    for page in pages:\n        rows.extend(page)\n    return rows"
    },
    {
      id: "time-front-insert-reverse",
      title: "Reversal shifts the whole result each time",
      context: "The audit endpoint returns up to two million event IDs in reverse arrival order.",
      code: "def newest_first(event_ids):\n    result = []\n    for event_id in event_ids:\n        result.insert(0, event_id)\n    return result",
      question: "Which comment identifies the important algorithmic problem?",
      hint: "Consider what a Python list must move when an item is inserted at index zero.",
      answer: "Each front insertion shifts every existing element, so n IDs take O(n squared) time. Build in arrival order and reverse once, or appendleft to a deque.",
      distractors: [
        wrong("The loop should copy event_ids first because iterating a caller-owned collection while creating result can skip values if result grows and establishes no ordering contract for the copied input.", "The code mutates only result, not event_ids, so iteration stability is not the production risk described here."),
        wrong("Preallocate result with [None] * len(event_ids) and continue calling insert at zero so Python can reuse the reserved slots.", "Python lists do not expose reserved front slots through this pattern; insert still shifts elements and also grows beyond the preallocated length."),
        wrong("Sort result in descending identifier order after the loop, because reversing arrival order and sorting IDs are equivalent for audit events across independently generated identifiers.", "Identifiers need not encode arrival order, and an extra sort changes the contract while adding O(n log n) work.")
      ],
      correctIndex: 2,
      explanation: "A Python list is a contiguous array. Inserting at its front moves the entire existing prefix, producing a quadratic total across n insertions.",
      principle: "Match a sequence operation to the data structure's cheap end: list append is amortized O(1), while insertion at the front is O(n). When the desired output is simply reversed input, collect once and reverse once so the review can defend a linear bound.",
      correctedCode: "def newest_first(event_ids):\n    result = list(event_ids)\n    result.reverse()\n    return result"
    },
    {
      id: "time-frequency-count-loop",
      title: "Every frequency recounts the full input",
      context: "A fraud feature records the occurrence count for every distinct device fingerprint in a batch of one million events.",
      code: "def device_frequencies(device_ids):\n    return {device_id: device_ids.count(device_id)\n            for device_id in set(device_ids)}",
      question: "What should the reviewer request before approving this batch path?",
      hint: "Count the full-list scans performed when many device IDs are distinct.",
      answer: "count scans the full list once per distinct ID, which becomes quadratic when most IDs differ. Count all occurrences in one pass with Counter.",
      distractors: [
        wrong("Remove set so the comprehension includes every event; duplicate dictionary keys will be overwritten with the same correct count while repeating the scan for duplicate events as well.", "Removing set can trigger the same full scan once per event, increasing redundant work rather than fixing it."),
        wrong("Sort device_ids before the comprehension because list.count uses binary search automatically when values are ordered or can exploit ordering metadata in its implementation.", "Python's list.count always scans linearly; it does not switch to binary search on sorted lists."),
        wrong("Convert device_ids to a tuple so repeated count calls use immutable storage and can share cached frequency results between calls or processes.", "Tuple.count is also a linear scan and Python does not cache its results, so immutability does not change complexity.")
      ],
      correctIndex: 3,
      explanation: "There can be O(n) distinct identifiers, and each list.count performs O(n) comparisons. Counter produces the same frequency map in one traversal.",
      principle: "A compact comprehension can still hide a nested scan when its expression calls count, index, min, max, or another linear operation. Multiply the outer cardinality by the inner operation's cost, then prefer a one-pass index or aggregation when the workload can grow independently.",
      correctedCode: "from collections import Counter\n\ndef device_frequencies(device_ids):\n    return dict(Counter(device_ids))"
    },
    {
      id: "time-selection-sort-loop",
      title: "A hand-written sort rescans every suffix",
      context: "A reconciliation report orders up to five hundred thousand unmatched balances before emitting them.",
      code: "def ordered_balances(values):\n    pending = list(values)\n    result = []\n    while pending:\n        smallest = min(pending)\n        pending.remove(smallest)\n        result.append(smallest)\n    return result",
      question: "Which review gives the clearest scaling guidance?",
      hint: "Both min and remove search a list whose size shrinks only one item at a time.",
      answer: "Each iteration scans the remaining list for min and again for remove, yielding O(n squared) time. Use sorted for O(n log n) behavior and clearer intent.",
      distractors: [
        wrong("Replace pending with a set so min and remove are both constant time while retaining duplicate balances in the output.", "Set removal is average O(1), but min remains linear and a set also discards duplicate balances required by the report."),
        wrong("Call pending.sort() at the start but keep selecting min and removing it, because sorted storage makes both operations constant time.", "Min may find the first value quickly in practice, but remove and front deletion still shift the list; repeated mutation remains quadratic."),
        wrong("Move result.append before pending.remove so the output list grows independently of the shrinking search collection.", "Changing statement order does not alter either full scan or the total number of iterations.")
      ],
      correctIndex: 0,
      explanation: "This is selection sort expressed with Python list operations, including an additional linear removal. Python's built-in sort has a much better worst-case bound.",
      principle: "Treat custom ordering loops as algorithms that need an explicit complexity justification, especially when standard library operations already encode mature choices. In review, name the input bound, compare O(n squared) with O(n log n), and prefer the simpler primitive unless a measured domain property changes the tradeoff.",
      correctedCode: "def ordered_balances(values):\n    return sorted(values)"
    },
    {
      id: "time-keyed-join-nested",
      title: "A join scans every owner for every project",
      context: "The export joins 300,000 projects to 80,000 owners, and owner IDs are unique in the owner feed.",
      code: "def attach_owner(projects, owners):\n    rows = []\n    for project in projects:\n        owner = next(o for o in owners if o.id == project.owner_id)\n        rows.append((project, owner))\n    return rows",
      question: "What is the strongest review for this workload?",
      hint: "Ask how many owner records may be inspected for each project.",
      answer: "The generator can scan all owners for every project. Build one owner_by_id dictionary, then perform O(1) average lookups for an O(P + O) join.",
      distractors: [
        wrong("Convert owners to a tuple before the loop so next can resume from its previous position instead of restarting the scan.", "A fresh generator expression is created for each project and always starts at the beginning, regardless of tuple or list storage."),
        wrong("Sort projects by owner_id so adjacent projects share the same next generator and reuse the owner found for the prior project or make that state visible to later generator expressions.", "The current code creates no shared iterator or cache; sorting projects alone does not prevent repeated scans."),
        wrong("Replace next with any to stop at the first match, then fetch the matching owner in a second pass only when it exists.", "Any would return a Boolean rather than the owner and the second pass would retain or increase the same nested-scan cost.")
      ],
      correctIndex: 1,
      explanation: "The code performs a linear owner search per project, so independent growth in both feeds multiplies cost. A keyed index makes each lookup constant on average.",
      principle: "When two collections are joined by a stable key, review whether one side is rescanned for every element of the other. If memory permits, index the uniquely keyed side once, state duplicate and missing-key behavior explicitly, and reduce multiplicative work to the sum of input sizes.",
      correctedCode: "def attach_owner(projects, owners):\n    owner_by_id = {owner.id: owner for owner in owners}\n    return [(project, owner_by_id[project.owner_id])\n            for project in projects]"
    },
    {
      id: "time-offset-pagination",
      title: "Deep pages rescan discarded database rows",
      context: "A nightly Python worker exports every order from a table that receives writes continuously and already contains hundreds of millions of rows.",
      code: "def export_orders(db, page_size=1000):\n    offset = 0\n    while rows := db.fetch_orders(limit=page_size, offset=offset):\n        write(rows)\n        offset += page_size",
      question: "Which architectural review matters most at this scale?",
      hint: "Consider both the work of a large OFFSET and rows inserted during the export.",
      answer: "Large offsets force the database to walk and discard an increasing prefix and can shift under writes. Page by a stable indexed key and persist the last key.",
      distractors: [
        wrong("Increase page_size after every page so the number of Python loop iterations falls even though offsets continue to grow and may exceed database packet and memory budgets before later pages.", "Larger pages do not remove database prefix scans and increase memory and timeout risk as the export progresses."),
        wrong("Run several offset ranges concurrently because each worker can independently export a fixed numeric page interval, while a mutable result set would still make those ranges overlap or leave gaps.", "Concurrent offsets still rescan prefixes and mutable ordering can create gaps or duplicates between workers."),
        wrong("Cache every completed offset in Redis so retries can resume at the same numeric page after a worker interruption.", "A saved offset resumes the unstable position, not a durable record boundary, and preserves the deep-scan cost.")
      ],
      correctIndex: 2,
      explanation: "Offset pagination gets progressively more expensive and is unstable when earlier rows are inserted or removed. Keyset pagination turns the checkpoint into a durable ordering boundary.",
      principle: "For large mutable datasets, pagination is a consistency and complexity contract, not just a loop detail. Require a unique stable order, an indexed continuation key, explicit snapshot semantics, and a persisted checkpoint so cost per page and restart behavior remain predictable.",
      correctedCode: "def export_orders(db, page_size=1000, last_id=0):\n    while rows := db.fetch_orders_after(id=last_id, limit=page_size):\n        write(rows)\n        last_id = rows[-1].id\n        save_checkpoint(last_id)"
    },
    {
      id: "time-repeated-min-window",
      title: "Each dispatch rescans all pending jobs",
      context: "The scheduler chooses the earliest deadline from a queue that can hold one million pending jobs and receives new jobs continuously.",
      code: "def dispatch_all(pending):\n    jobs = list(pending)\n    while jobs:\n        job = min(jobs, key=lambda item: item.deadline)\n        jobs.remove(job)\n        dispatch(job)",
      question: "What data-structure change should the review request?",
      hint: "The operation repeatedly needs the smallest item while removing one element.",
      answer: "Repeated min and list removal make dispatch O(n squared). Maintain a heap so construction is O(n) and each earliest-job removal is O(log n).",
      distractors: [
        wrong("Use a deque and call popleft, because a deque automatically keeps objects ordered by the deadline key as jobs arrive and offers no protection when a later job arrives with an earlier deadline.", "A deque provides cheap end operations but does not order arbitrary deadlines; popleft is correct only if another contract guarantees sorted arrival."),
        wrong("Store jobs in a set so removal is O(1), then continue calling min to select the earliest deadline each time while every extraction still scans all remaining elements for the minimum deadline.", "Set removal becomes cheap, but every min still scans the remaining jobs, leaving quadratic total selection work."),
        wrong("Sort jobs before every dispatch so the earliest deadline is always at index zero and remove it with pop(0), combining O(n log n) sorting with an O(n) shift on every iteration.", "Repeated sorting is even more expensive, and pop(0) shifts the remaining list on every dispatch.")
      ],
      correctIndex: 3,
      explanation: "The workload is a priority queue: repeatedly insert and remove the minimum. A heap directly supports those operations without rescanning the whole queue.",
      principle: "Choose a data structure from the operations repeated by the workload, not from the container that is easiest to start with. For priority scheduling, state insertion and extraction rates, use a heap for logarithmic updates, and define a deterministic tie-breaker before concurrency makes ordering observable.",
      correctedCode: "import heapq\n\ndef dispatch_all(pending):\n    jobs = [(job.deadline, job.id, job) for job in pending]\n    heapq.heapify(jobs)\n    while jobs:\n        _, _, job = heapq.heappop(jobs)\n        dispatch(job)"
    }
  ],
  8: [
    {
      id: "space-dense-adjacency",
      title: "A sparse dependency graph becomes a dense matrix",
      context: "The topology service stores about 50,000 services and roughly three outbound dependencies per service.",
      code: "def dependency_matrix(services, edges):\n    size = len(services)\n    matrix = [[False] * size for _ in range(size)]\n    for source, target in edges:\n        matrix[source][target] = True\n    return matrix",
      question: "Which review addresses the dominant capacity risk?",
      hint: "Compare allocated cells with the number of relationships that actually exist.",
      answer: "The matrix allocates O(V squared) references for an O(V + E) sparse graph. Store adjacency sets keyed by source so memory follows actual edges.",
      distractors: [
        wrong("Replace False with 0 because small integers use less memory than Boolean objects in every matrix cell while leaving the allocation and lookup semantics otherwise unchanged.", "Both values are shared singleton-like references in these lists; changing the value does not remove billions of allocated slots."),
        wrong("Build each row with a generator so matrix creation is lazy while callers continue using matrix[source][target].", "Generators do not support indexed reuse as a matrix, and eventually materializing rows preserves the same quadratic allocation."),
        wrong("Transpose the matrix after construction so each service's inbound dependencies are contiguous in memory.", "Transposition creates more work and potentially another dense structure without changing the number of allocated cells.")
      ],
      correctIndex: 0,
      explanation: "A 50,000 by 50,000 Python list matrix contains 2.5 billion slots even though only about 150,000 edges exist. Sparse adjacency storage follows the data shape.",
      principle: "Space complexity must reflect density, not only the number of logical entities. When relationships are sparse, reject O(V squared) representations unless constant-time arbitrary pair lookup is proven necessary and the concrete memory budget includes Python object overhead.",
      correctedCode: "from collections import defaultdict\n\ndef dependency_graph(services, edges):\n    adjacency = defaultdict(set)\n    for source, target in edges:\n        adjacency[source].add(target)\n    return adjacency"
    },
    {
      id: "space-retry-closure-capture",
      title: "Retry callbacks retain every request payload",
      context: "A degraded downstream can leave 2,000 delayed retries queued, and each decoded request payload may occupy several megabytes.",
      code: "def schedule_retries(requests, scheduler):\n    for request in requests:\n        payload = decode(request.body)\n        scheduler.later(60, lambda payload=payload: send(payload))",
      question: "What hidden retention issue should block this design?",
      hint: "Ask what the default argument keeps reachable until every callback runs.",
      answer: "Each closure owns its decoded payload until the delay expires, so backlog memory scales with payload size. Queue a durable request ID and reload bounded data at execution.",
      distractors: [
        wrong("Remove payload=payload from the lambda so every callback shares one loop variable and only the final payload stays in memory, even though each delayed call could send private data from the wrong tenant.", "That reduces retention by introducing late-binding corruption: all callbacks would send the final request's payload."),
        wrong("Call copy.copy(payload) in the default argument so the callback retains a shallow object rather than the decoded request while keeping every referenced request object reachable through the copied wrapper.", "A shallow copy still references the large nested data and may add another container without changing backlog ownership."),
        wrong("Convert the callback list to a generator before passing it to scheduler so callback allocation becomes lazy.", "The scheduler must retain each delayed job, and every retained closure still keeps its payload reachable.")
      ],
      correctIndex: 1,
      explanation: "Default arguments correctly bind each payload but also extend its lifetime to the callback's lifetime. Under outage backlog, memory becomes backlog multiplied by payload size.",
      principle: "Review asynchronous queues for everything a task transitively retains, including closures, trace context, request objects, and decoded bodies. Prefer compact durable identifiers plus bounded reloads, and calculate worst-case retained bytes from backlog limits rather than normal latency.",
      correctedCode: "def schedule_retries(requests, scheduler):\n    for request in requests:\n        request_id = persist_for_retry(request)\n        scheduler.later(60, send_persisted, request_id)"
    },
    {
      id: "space-response-body-retention",
      title: "A health sweep retains every response body",
      context: "The regional diagnostic polls 40,000 endpoints whose debug response bodies can each reach one megabyte, but the report needs only status and latency.",
      code: "def sweep(endpoints, client):\n    responses = []\n    for endpoint in endpoints:\n        responses.append(client.get(endpoint))\n    return summarize(responses)",
      question: "Which change best aligns memory with the output contract?",
      hint: "Determine which response fields summarize actually consumes and when a body can be released.",
      answer: "Holding response objects retains all bodies until the sweep ends. Extract the small status metrics per response, close it, and aggregate incrementally.",
      distractors: [
        wrong("Store the responses in a tuple instead of a list so Python can compact the collection once the final endpoint has been polled, but without releasing any body buffer or socket owned by those response objects.", "Tuple slots are only slightly different; the same response objects and their large bodies remain strongly reachable."),
        wrong("Run all requests with asyncio.gather so response bodies arrive sooner and spend less wall-clock time in the collection, especially when slow consumers cause many completed bodies to await final aggregation.", "Unbounded gathering can increase simultaneous retained bodies and does not change peak ownership before summarization."),
        wrong("Call gc.collect after every append so completed response bodies are reclaimed before the next endpoint is fetched, even though forcing it repeatedly would add CPU pauses to the sweep.", "The list still holds strong references to every response, so garbage collection cannot reclaim any of those bodies.")
      ],
      correctIndex: 2,
      explanation: "The implementation retains data that the final report does not need. Streaming a compact accumulator makes peak memory independent of the endpoint count and body sizes.",
      principle: "For fan-out aggregation, distinguish the evidence needed for the result from the full objects used to obtain it. Project and release each response promptly, bound concurrency, and make peak memory a function of in-flight work rather than total workload size.",
      correctedCode: "def sweep(endpoints, client):\n    summary = Summary()\n    for endpoint in endpoints:\n        with client.get(endpoint) as response:\n            summary.add(response.status_code, response.elapsed)\n    return summary.finish()"
    },
    {
      id: "space-json-double-buffer",
      title: "Serialization holds text and bytes together",
      context: "The export can exceed two gigabytes and must be written to object storage without loading another complete representation in memory.",
      code: "def upload_export(records, bucket):\n    text = json.dumps(records)\n    payload = text.encode(\"utf-8\")\n    bucket.put(payload)",
      question: "What is the most important space-complexity comment?",
      hint: "Track records, the Unicode JSON string, and encoded bytes at the upload call.",
      answer: "The function holds the object graph, full JSON text, and full bytes concurrently. Stream encoder chunks to a multipart upload or bounded temporary file.",
      distractors: [
        wrong("Delete text immediately after encode so Python can release the Unicode buffer before bucket.put begins.", "Peak memory has already occurred during encode, when both the complete text and complete bytes must coexist."),
        wrong("Use ensure_ascii=True so non-ASCII characters become escape sequences and every JSON character fits in one byte.", "Escaping can enlarge output and json.dumps still builds a complete string before encoding it."),
        wrong("Compress payload after encoding because a smaller final byte string guarantees the serializer never exceeds the memory limit.", "Compression usually introduces another buffer and cannot reduce the earlier peak created by complete text and bytes.")
      ],
      correctIndex: 3,
      explanation: "Materializing each representation creates a large multiplicative peak, not merely the final payload size. Streaming constrains live buffers while preserving output.",
      principle: "When data crosses representation boundaries, include every simultaneously live form in the peak-memory calculation. For large exports, require incremental encoding, bounded buffers, backpressure, and an upload protocol that accepts chunks instead of a single in-memory bytes object.",
      correctedCode: "def upload_export(records, bucket):\n    with bucket.multipart_writer() as writer:\n        for chunk in json.JSONEncoder().iterencode(records):\n            writer.write(chunk.encode(\"utf-8\"))"
    },
    {
      id: "space-copy-on-write-mutation",
      title: "Worker initialization defeats copy-on-write sharing",
      context: "A pre-fork Python server loads a six-gigabyte recommendation model, then 16 workers apply the same calibration and create local caches.",
      code: "MODEL = load_model()\n\ndef worker_started():\n    MODEL.weights += calibration_vector()\n    MODEL.cache = {}",
      question: "Which capacity concern should the reviewer raise?",
      hint: "Consider what happens to shared memory pages when each child mutates model-owned state.",
      answer: "Post-fork model mutation dirties copy-on-write pages and can multiply resident memory per worker. Separate mutable caches and verify sharing with RSS/PSS measurements.",
      distractors: [
        wrong("Declare MODEL global inside worker_started so Python knows the object should remain shared by all operating-system processes.", "The global keyword affects name binding within one interpreter; it does not create shared mutable memory across processes."),
        wrong("Call gc.freeze in every child after warming so the model's modified pages are merged back into the parent's address space.", "Garbage-collector freezing does not merge process pages or reverse copy-on-write dirtiness."),
        wrong("Replace the dictionary cache with functools.lru_cache because decorator-managed entries are stored outside the model's memory pages and each process can still populate a separate large key-and-value working set under traffic.", "An LRU cache is still mutable process-local memory and may also grow independently in every worker.")
      ],
      correctIndex: 0,
      explanation: "Preloading saves memory only while workers leave shared pages untouched. Mutating a large object graph after fork can turn nominal sharing into per-worker copies.",
      principle: "For multi-process Python services, reason about physical memory and copy-on-write boundaries, not only object size in one interpreter. Keep large preloaded structures immutable, isolate bounded worker caches, and validate the deployment with proportional-set-size measurements under realistic warm-up.",
      correctedCode: "MODEL = load_model()\nMODEL.weights += calibration_vector()\nMODEL.freeze()\n\ndef worker_started():\n    global ITEM_CACHE\n    ITEM_CACHE = BoundedCache(max_entries=10_000)"
    },
    {
      id: "space-bytes-concatenation-peak",
      title: "Every download chunk rebuilds the body",
      context: "A proxy accepts artifact downloads up to four gigabytes and may forward them to a consumer that supports streaming.",
      code: "def download(client, url):\n    body = b\"\"\n    for chunk in client.stream(url):\n        body += chunk\n    return body",
      question: "What review best captures both time and peak-memory risk?",
      hint: "Bytes are immutable, so identify what each += must allocate and copy.",
      answer: "Each concatenation allocates a new bytes object and recopies the accumulated body, causing quadratic copying and large transient peaks. Stream chunks to the consumer.",
      distractors: [
        wrong("Increase the HTTP chunk size to one gigabyte so the loop performs only four concatenations for the largest artifact and can hold several gigabytes simultaneously before one consumer write.", "Huge chunks create unacceptable baseline memory and still require old and new bodies to coexist during concatenation."),
        wrong("Convert every chunk to memoryview before += so the final bytes object references network buffers without copying them, although immutable bytes must still allocate the full combined result at each step.", "Concatenating a memoryview into immutable bytes still creates and copies into a new bytes object."),
        wrong("Call bytes(body) after every iteration so Python can compact any unused capacity left by the previous concatenation.", "The body is already an exact immutable bytes object; another conversion cannot remove the repeated allocations.")
      ],
      correctIndex: 1,
      explanation: "Immutable bytes concatenation repeatedly copies the complete prefix. When the downstream accepts chunks, retaining the whole artifact is unnecessary in the first place.",
      principle: "A streaming source does not create a streaming pipeline if an intermediate layer reassembles the entire payload. Preserve chunking end to end, propagate backpressure, and use a bounded spool only when an API contract truly requires seekable or complete input.",
      correctedCode: "def download(client, url, consumer):\n    for chunk in client.stream(url):\n        consumer.write(chunk)"
    },
    {
      id: "space-pairwise-distance-map",
      title: "A nearest-neighbor job stores every pair",
      context: "The matching service needs the closest warehouse for each of 200,000 delivery points, and warehouses have latitude-longitude coordinates.",
      code: "def nearest(points, warehouses):\n    distances = {(p.id, w.id): distance(p, w)\n                 for p in points for w in warehouses}\n    return choose_nearest(distances)",
      question: "Which review challenges the right resource bound?",
      hint: "The output has one warehouse per point; compare that with entries in distances.",
      answer: "The dictionary materializes every point-warehouse pair, O(P times W) memory, although only one best match per point survives. Use a spatial index or track one running best.",
      distractors: [
        wrong("Store distances as floats in an array instead of a dictionary so pairwise memory becomes O(P + W), even though the product still contains one entry for every point and warehouse and can exceed addressable memory.", "A denser container lowers per-entry overhead but still contains P times W values, so the asymptotic allocation remains."),
        wrong("Round every distance to two decimals before storing it because smaller numeric precision makes Python float objects use fewer bytes, without reducing the number of pair objects and dictionary entries retained at the same time.", "Python floats have fixed object size regardless of displayed precision, and all pair entries still remain resident."),
        wrong("Invert dictionary keys to (warehouse_id, point_id) so choose_nearest can process one warehouse's distances contiguously while still retaining the complete Cartesian set throughout the full job.", "Changing key order does not reduce the number of retained pairs or align storage with one result per point.")
      ],
      correctIndex: 2,
      explanation: "The intermediate is the Cartesian product while the desired output is linear in points. Incremental minima avoid retention; a spatial index can also reduce computation.",
      principle: "Compare intermediate cardinality with output cardinality whenever code builds pairwise maps, matrices, or cross products. If only an aggregate or best candidate survives, stream the reduction or use a domain index so memory tracks the result rather than every discarded candidate.",
      correctedCode: "def nearest(points, warehouses):\n    index = SpatialIndex(warehouses)\n    return {point.id: index.nearest(point) for point in points}"
    },
    {
      id: "space-deepcopy-history",
      title: "Every workflow step snapshots the full state",
      context: "A long-running migration can execute 10,000 steps, while its mutable state includes millions of processed identifiers.",
      code: "def run_migration(state, steps):\n    history = []\n    for step in steps:\n        history.append(copy.deepcopy(state))\n        step.apply(state)\n    return state, history",
      question: "What should an L6 reviewer require from the rollback design?",
      hint: "Multiply state size by step count and ask what rollback granularity is actually promised.",
      answer: "Full snapshots make memory O(steps times state size) and copy more as state grows. Store bounded checkpoints plus reversible deltas in durable storage.",
      distractors: [
        wrong("Use copy.copy instead so each snapshot has a separate top-level dictionary while nested migration collections remain shared.", "Shared nested collections would mutate across snapshots, making rollback history incorrect while still retaining many containers."),
        wrong("Force gc.collect after each snapshot so Python can discard earlier history once the next step succeeds.", "History intentionally holds every snapshot, so the garbage collector cannot release them."),
        wrong("Serialize each snapshot with pickle and keep the resulting bytes in history because compact binary data has constant size per step.", "Serialized snapshots still scale with full state and step count, and serialization adds CPU and temporary memory." )
      ],
      correctIndex: 3,
      explanation: "Deep copies preserve rollback state but multiply a growing object graph by the number of steps. A durable delta log and periodic checkpoints bound memory and support restart.",
      principle: "Rollback is a recovery contract that needs explicit granularity, retention, and durability; it is not justification for unlimited in-memory snapshots. Prefer reversible operations, compact deltas, and periodic persisted checkpoints, then test recovery from a process loss rather than only an exception.",
      correctedCode: "def run_migration(state, steps, journal):\n    for index, step in enumerate(steps):\n        journal.append(step.inverse_for(state))\n        step.apply(state)\n        if index % 100 == 0:\n            journal.checkpoint(state)\n    return state"
    }
  ],
  9: [
    {
      id: "concurrency-semaphore-leak",
      title: "A failed request consumes a permit forever",
      context: "The async client limits outbound calls to twenty, but timeouts and task cancellation are normal during dependency incidents.",
      code: "async def fetch(url, client, semaphore):\n    await semaphore.acquire()\n    response = await client.get(url)\n    semaphore.release()\n    return response",
      question: "Which concurrency failure should block this helper?",
      hint: "Trace the permit when client.get raises or the coroutine is cancelled.",
      answer: "An exception or cancellation before release permanently leaks a permit and can eventually stall every caller. Use async with semaphore so exit always releases it.",
      distractors: [
        wrong("Move semaphore.release before client.get so permits cannot leak when the dependency raises an exception, even though every caller can then enter the remote operation at once during an outage.", "Releasing before the protected operation removes the concurrency bound and permits unlimited simultaneous requests."),
        wrong("Catch only asyncio.TimeoutError and release there because cancellation cannot interrupt a coroutine while it is awaiting network I/O, ignoring connection resets and unexpected client errors before release.", "Cancellation is delivered at await points, and other exceptions can also bypass a timeout-only release path."),
        wrong("Create a new Semaphore(20) inside every fetch call so a failed request can discard its own damaged semaphore.", "A per-call semaphore coordinates nothing across calls, so the intended shared limit disappears entirely.")
      ],
      correctIndex: 0,
      explanation: "Acquire and release are one ownership lifecycle. Any exit path between them leaks capacity unless structured cleanup releases the semaphore.",
      principle: "Concurrency permits, locks, and pooled resources must be released on success, failure, timeout, and cancellation. Prefer async context managers or try-finally, then test cancellation explicitly because incident behavior often exercises exits that happy-path load tests never reach.",
      correctedCode: "async def fetch(url, client, semaphore):\n    async with semaphore:\n        return await client.get(url)"
    },
    {
      id: "concurrency-condition-if",
      title: "A woken consumer assumes work still exists",
      context: "Several async consumers share one deque; a producer notifies all consumers whenever it appends a batch.",
      code: "async def take(queue, condition):\n    async with condition:\n        if not queue:\n            await condition.wait()\n        return queue.popleft()",
      question: "What synchronization rule is missing?",
      hint: "After waking, another consumer may acquire the condition first and take the item.",
      answer: "A notification is not a reservation; the predicate may be false again when this task resumes. Wait in a loop or use condition.wait_for(lambda: queue).",
      distractors: [
        wrong("Replace notify_all with notify so exactly one arbitrary consumer wakes and the queue can never be empty when it resumes, although cancellation or a batch-size mismatch can still leave the predicate false.", "Even notify does not reserve an item, and cancellation or another state change can invalidate assumptions; the predicate still must be rechecked."),
        wrong("Remove the condition lock before popleft so every awakened consumer can inspect the queue without waiting for another consumer, allowing two consumers to observe availability before either removes the same single item.", "Removing mutual exclusion creates a race between the check and removal and makes empty pops more likely."),
        wrong("Catch IndexError from popleft and return None so the queue can use notification as a best-effort delivery signal while downstream code mistakes a missing item for successfully consumed work.", "Returning None changes a blocking-consumer contract and can silently drop required work rather than synchronizing correctly.")
      ],
      correctIndex: 1,
      explanation: "Condition notifications only tell waiters that state may have changed. Each waiter must re-evaluate the guarded predicate while holding the lock.",
      principle: "Treat a condition variable as a prompt to recheck shared state, never as proof that a resource belongs to the awakened waiter. Guard the predicate and state transition with the same lock, loop until the predicate holds, and define cancellation behavior for blocked consumers.",
      correctedCode: "async def take(queue, condition):\n    async with condition:\n        await condition.wait_for(lambda: bool(queue))\n        return queue.popleft()"
    },
    {
      id: "concurrency-optimistic-version",
      title: "Two updates silently overwrite one balance",
      context: "Different workers can apply independent account adjustments at the same time, and every accepted adjustment must be reflected exactly once.",
      code: "def apply_adjustment(db, account_id, amount):\n    account = db.read_account(account_id)\n    new_balance = account.balance + amount\n    db.execute(\"UPDATE account SET balance=? WHERE id=?\",\n               new_balance, account_id)",
      question: "Which review protects concurrent correctness without assuming one process?",
      hint: "Let two workers read the same old balance before either writes.",
      answer: "The write has no version predicate, so both workers can read the same balance and the later write loses one adjustment. Use an atomic update or compare-and-swap version.",
      distractors: [
        wrong("Cache each account object in the worker so repeated adjustments reuse the newest balance without another database read.", "Process-local caches diverge across workers and make stale writes more likely; they cannot coordinate the shared record."),
        wrong("Add a threading.Lock around this function so only one request in the current Python process updates an account at a time.", "A local lock does not coordinate other processes, hosts, scripts, or database clients that update the same row."),
        wrong("Retry the same unconditional UPDATE after any database error so transient conflicts eventually converge on the latest balance.", "Blind retry can repeat side effects and still overwrites a value computed from a stale read; it needs an atomic predicate or operation." )
      ],
      correctIndex: 2,
      explanation: "This is a lost update across workers. The database must perform the addition atomically or reject a write whose version no longer matches the value read.",
      principle: "When correctness depends on read-modify-write state, identify the system that owns serialization and encode the invariant there. Prefer atomic database expressions or versioned compare-and-swap, handle conflicts explicitly, and test two real concurrent transactions rather than only threads in one process.",
      correctedCode: "def apply_adjustment(db, account_id, amount):\n    db.execute(\n        \"UPDATE account SET balance = balance + ? WHERE id = ?\",\n        amount, account_id,\n    )"
    },
    {
      id: "concurrency-lock-fencing",
      title: "An expired lease still writes as leader",
      context: "A reconciliation job takes a 30-second Redis lease, but dependency pauses can make one run last longer than the lease.",
      code: "def reconcile(lock, store):\n    if not lock.acquire(\"reconcile\", ttl=30):\n        return\n    result = calculate_result()\n    store.write_result(result)\n    lock.release(\"reconcile\")",
      question: "What distributed-concurrency risk remains after lock acquisition?",
      hint: "Imagine worker A pauses past 30 seconds and worker B acquires a new lease.",
      answer: "After expiry, an old worker can resume and overwrite the new leader's result. Issue monotonic fencing tokens and make the store reject writes from older tokens.",
      distractors: [
        wrong("Increase the lease to ten minutes so normal reconciliations are unlikely to outlive it, while retaining the same unconditional write and no bound on a stop-the-world pause or longer network partition.", "A longer guess reduces frequency but cannot guarantee safety during pauses, overload, or dependency incidents."),
        wrong("Renew the lease in a background thread and assume successful renewal means no other worker can have acquired it.", "Renewal can race with expiry or lose connectivity; without fenced writes a stale owner may still act after losing authority."),
        wrong("Call release in finally so the first worker always deletes the lock even if another worker has acquired a replacement lease.", "An ownership-blind release can delete the new worker's lock and make overlap worse; release must also verify ownership." )
      ],
      correctIndex: 3,
      explanation: "A lease limits how long ownership is believed, not what a paused former owner may do later. Fencing moves the authority check to the protected resource.",
      principle: "Distributed locks are leases under partial failure, so expiry can create overlapping owners even when acquisition is atomic. Use ownership-safe release, monotonic fencing at the write boundary, and idempotent operations; never base correctness only on a generously sized TTL.",
      correctedCode: "def reconcile(lock, store):\n    token = lock.acquire_with_fencing(\"reconcile\", ttl=30)\n    if token is None:\n        return\n    result = calculate_result()\n    store.write_if_newer(result, fencing_token=token)"
    },
    {
      id: "concurrency-result-order",
      title: "Completion order replaces input order",
      context: "The API promises that each returned quote occupies the same position as its requested product, even when providers respond at different speeds.",
      code: "async def quotes(product_ids):\n    results = []\n\n    async def load(product_id):\n        results.append(await fetch_quote(product_id))\n\n    await asyncio.gather(*(load(pid) for pid in product_ids))\n    return results",
      question: "Which race affects the public response contract?",
      hint: "Appending is safe within one event loop, but task completion order is not request order.",
      answer: "Results are appended by response timing, so positions can mismatch product_ids. Return each task's value through gather, which preserves awaitable order, or store by index.",
      distractors: [
        wrong("Protect results.append with an asyncio.Lock because simultaneous appends can corrupt Python list memory in a single event loop and the lock will restore the product-to-result association.", "The event loop runs Python code cooperatively and append itself does not await; a lock would not restore requested ordering."),
        wrong("Sort results by quote price before returning so slow providers cannot influence the order of the response.", "Sorting by a domain value changes the positional contract and still loses the product-to-result association."),
        wrong("Use asyncio.as_completed and append each yielded result, because it explicitly documents that tasks may finish concurrently and makes the API return completion order more efficiently.", "As_completed intentionally yields completion order, which is exactly the ordering mismatch the API must avoid." )
      ],
      correctIndex: 0,
      explanation: "The shared list will not be structurally corrupted, but nondeterministic completion changes semantic ordering. Gather already returns values in input awaitable order.",
      principle: "Concurrency safety includes deterministic association, not only freedom from data-structure corruption. Preserve identity or input index across fan-out, define whether results are ordered or keyed, and write delay-controlled tests that force completion in a different order.",
      correctedCode: "async def quotes(product_ids):\n    return await asyncio.gather(\n        *(fetch_quote(product_id) for product_id in product_ids)\n    )"
    },
    {
      id: "concurrency-connection-across-await",
      title: "A database connection waits on a remote API",
      context: "The service has a 30-connection pool and can process hundreds of webhook deliveries concurrently during traffic spikes.",
      code: "async def handle(event, db, client):\n    async with db.connection() as connection:\n        account = await connection.load_account(event.account_id)\n        verdict = await client.score(account)\n        await connection.save_verdict(event.id, verdict)",
      question: "What resource-concurrency review is most important?",
      hint: "Track the scarce database connection while the unrelated scoring service is slow.",
      answer: "The code holds a pool connection across remote network latency, so slow scoring can starve unrelated database work. Release it before the API call, then reacquire for a guarded write.",
      distractors: [
        wrong("Increase the database pool to match peak webhook concurrency so every handler can keep its connection throughout scoring, even beyond the database server's safe connection ceiling while each checkout remains idle.", "That transfers pressure to the database, preserves long hold times, and can amplify an external slowdown into database overload."),
        wrong("Wrap client.score in asyncio.shield so cancellation cannot abandon a handler while it owns a database connection and cancelled requests continue occupying the pool after callers stop waiting.", "Shielding prolongs ownership after callers leave and does not reduce the pool starvation caused by remote latency."),
        wrong("Execute client.score with the database connection object so both dependencies share one context manager and close together, coupling cleanup and failure semantics across systems that share no transaction.", "Combining unrelated resource lifetimes makes the coupling stronger and does not free the scarce connection sooner." )
      ],
      correctIndex: 1,
      explanation: "The connection is idle but unavailable during the remote call. Under dependency slowness, the whole pool can be occupied by tasks doing no database work.",
      principle: "Keep ownership of scarce resources as narrow as the operations that require them, especially across await points with independent latency. Separate read, remote work, and write phases, then use versions or transactions to revalidate state that may change while the resource is released.",
      correctedCode: "async def handle(event, db, client):\n    async with db.connection() as connection:\n        account = await connection.load_account(event.account_id)\n        version = account.version\n    verdict = await client.score(account)\n    async with db.connection() as connection:\n        await connection.save_if_version(event.id, verdict, version)"
    },
    {
      id: "concurrency-stale-event-overwrite",
      title: "An older event finishes after a newer one",
      context: "Partition rebalancing and retries can make profile version 41 and version 42 process concurrently on different workers.",
      code: "def apply_profile_event(store, event):\n    profile = transform(event.payload)\n    store.put(event.user_id, profile)",
      question: "Which ordering safeguard belongs at the write boundary?",
      hint: "Arrival order and completion order are not guaranteed to match version order.",
      answer: "Version 41 can finish last and overwrite version 42. Persist the applied version and conditionally write only when event.version is newer.",
      distractors: [
        wrong("Sort events by version within each worker before processing its local batch so all writes occur in ascending order.", "Local sorting cannot coordinate other workers, retries, or delayed events and therefore cannot protect the shared store."),
        wrong("Add a random delay before every write so concurrent versions are less likely to finish at the same instant.", "Jitter can change collision timing but provides no ordering guarantee and can make the older event finish even later."),
        wrong("Use a process-wide lock keyed by user ID so only one coroutine on the current instance writes that profile at once.", "A process-local lock excludes neither other instances nor replay tools and still accepts an older event after a newer write." )
      ],
      correctIndex: 2,
      explanation: "Concurrent and retried delivery makes processing order nondeterministic. A version predicate at the durable store rejects stale state regardless of worker timing.",
      principle: "When events represent successive state, make ordering explicit in the data and enforce monotonicity where state is stored. Partitioning can improve normal order, but version-checked idempotent writes are the correctness boundary under retries, rebalances, and concurrent consumers.",
      correctedCode: "def apply_profile_event(store, event):\n    profile = transform(event.payload)\n    store.put_if_newer(\n        event.user_id, profile, version=event.version\n    )"
    },
    {
      id: "concurrency-lazy-singleton",
      title: "Two threads initialize one side-effecting client",
      context: "Worker threads call this helper during startup, and constructing MetricsClient registers a unique exporter and starts a background thread.",
      code: "_client = None\n\ndef metrics_client():\n    global _client\n    if _client is None:\n        _client = MetricsClient()\n    return _client",
      question: "What should the reviewer say about this lazy initialization?",
      hint: "The check and assignment are separate operations, and construction can release the GIL.",
      answer: "Two threads can both observe None and create side-effecting clients. Initialize before starting workers or protect creation with a lock and a second check.",
      distractors: [
        wrong("Rely on the GIL because it guarantees the entire if block, including MetricsClient construction, runs as one atomic operation even while the constructor registers an exporter or opens a socket.", "The GIL does not make multi-bytecode sequences atomic, and constructors can release it during I/O or extension calls."),
        wrong("Move global _client below the if statement so each thread reads the module value before it is allowed to assign.", "The global declaration changes binding rules, not scheduling or atomicity between the check and construction."),
        wrong("Replace None with a unique object sentinel so identity comparison prevents two threads from observing the same missing value.", "A sentinel distinguishes states but both threads can still read that same missing sentinel before either assigns." )
      ],
      correctIndex: 3,
      explanation: "Check-then-initialize is not atomic. Duplicate construction is especially dangerous when constructors register resources or start threads even if only one object is ultimately stored.",
      principle: "Lazy initialization is shared-state publication and needs a concurrency model, particularly when construction has side effects. Prefer deterministic startup wiring; otherwise synchronize creation, safely publish the fully initialized object, and test duplicate-call behavior under real threads.",
      correctedCode: "_client = None\n_client_lock = threading.Lock()\n\ndef metrics_client():\n    global _client\n    if _client is None:\n        with _client_lock:\n            if _client is None:\n                _client = MetricsClient()\n    return _client"
    }
  ],
  10: [
    {
      id: "reliability-liveness-readiness",
      title: "A dependency outage restarts healthy processes",
      context: "Kubernetes uses this endpoint for both liveness and readiness, while the database can have short regional failovers.",
      code: "def health():\n    try:\n        database.ping()\n    except DatabaseError:\n        return {\"ok\": False}, 500\n    return {\"ok\": True}, 200",
      question: "Which operational review prevents a restart cascade?",
      hint: "Separate whether the process is stuck from whether it should receive new traffic.",
      answer: "A database failure should remove the pod from readiness, not prove its process is dead. Split a shallow liveness check from dependency-aware readiness.",
      distractors: [
        wrong("Return 200 whenever the database ping fails so Kubernetes keeps the pod both alive and ready during every dependency incident, even though handlers then accept work they cannot complete.", "Keeping an unable pod ready sends it more work and hides the dependency failure instead of separating probe purposes."),
        wrong("Make the liveness probe restart the pod after one failed ping so every instance reconnects quickly to the new database primary and all replicas churn together while the database is recovering.", "Simultaneous restarts add churn and load during failover; a healthy process does not become healthy by restarting because a dependency is unavailable."),
        wrong("Cache the last successful ping for ten minutes and report it from both probes to prevent transient database failures from changing status, masking recovery transitions beyond a safe serving window.", "A long cached success can route traffic to pods that cannot serve it and still conflates process health with serving readiness." )
      ],
      correctIndex: 0,
      explanation: "Liveness answers whether restarting this process can help. Readiness answers whether it should receive traffic; dependency health commonly belongs only in readiness.",
      principle: "Operational probes are control-plane contracts with different consequences, not interchangeable health summaries. Keep liveness shallow and process-local, make readiness reflect critical serving dependencies with sensible hysteresis, and test probe behavior during dependency outages before rollout.",
      correctedCode: "def live():\n    return {\"ok\": True}, 200\n\ndef ready():\n    try:\n        database.ping()\n    except DatabaseError:\n        return {\"ready\": False}, 503\n    return {\"ready\": True}, 200"
    },
    {
      id: "reliability-poison-message",
      title: "One malformed event retries forever",
      context: "The ordered consumer reads a busy partition, and schema-invalid events will never succeed without a producer correction.",
      code: "def consume(message, queue):\n    try:\n        handle(message)\n        queue.ack(message)\n    except Exception:\n        queue.nack(message, requeue=True)",
      question: "What failure-handling change protects throughput and diagnosis?",
      hint: "Ask whether every exception is transient and what happens to later partition messages.",
      answer: "Permanent failures can loop forever and block useful work. Classify errors, bound retries with backoff, then dead-letter the message with diagnostic metadata and alerting.",
      distractors: [
        wrong("Acknowledge every exception immediately and write only the exception text to logs so the partition always advances.", "This silently loses recoverable work and lacks the durable payload and context needed for replay or diagnosis."),
        wrong("Keep unlimited retries but add random jitter so poison events consume less capacity and later messages eventually overtake them.", "Jitter reduces synchronization but cannot make an invalid message succeed, and ordered partitions may still remain blocked."),
        wrong("Restart the consumer process after each exception so in-memory parser state cannot cause the same event to fail twice.", "A deterministic schema error survives restart, creating a crash loop without preserving an explicit failure record." )
      ],
      correctIndex: 1,
      explanation: "Retries are appropriate only for failures likely to recover. Poison messages need a bounded, observable terminal path that preserves evidence and enables controlled replay.",
      principle: "A production retry policy must distinguish transient, permanent, and unknown failures and define a bounded terminal state. Preserve payload, error class, attempt count, and correlation data in a dead-letter workflow, then assign ownership and a tested replay procedure.",
      correctedCode: "def consume(message, queue):\n    try:\n        handle(message)\n        queue.ack(message)\n    except TransientError:\n        queue.retry_with_backoff(message, max_attempts=5)\n    except Exception as error:\n        queue.dead_letter(message, error=error)\n        queue.ack(message)"
    },
    {
      id: "reliability-graceful-drain",
      title: "Shutdown abandons accepted work",
      context: "Deployments send SIGTERM with a 30-second grace period, and each worker owns messages that become visible again only if explicitly released.",
      code: "def on_sigterm(worker):\n    for task in worker.tasks:\n        task.cancel()\n    worker.close()",
      question: "Which lifecycle behavior should the reviewer require?",
      hint: "Distinguish stopping new work from resolving work already accepted.",
      answer: "Immediate cancellation can lose or duplicate in-flight effects. Stop accepting work, drain tasks within a deadline, and explicitly requeue anything unfinished before exit.",
      distractors: [
        wrong("Ignore SIGTERM so the process finishes every task even when it exceeds the orchestrator's grace period.", "The orchestrator will eventually kill the process without cleanup, producing less predictable recovery and rollout behavior."),
        wrong("Increase the grace period to the longest observed task duration while keeping immediate cancellation in the signal handler and no ownership record if the orchestrator kills the process first.", "A longer deadline has no benefit when the code cancels work immediately instead of using the available drain window."),
        wrong("Mark all worker tasks successful before cancelling them so the queue cannot redeliver work during a deployment.", "Acknowledging unfinished work creates data loss and hides which side effects were completed before shutdown." )
      ],
      correctIndex: 2,
      explanation: "Graceful shutdown is a protocol: quiesce, drain, resolve ownership, and exit within the platform deadline. Cancelling everything skips those guarantees.",
      principle: "Every long-running worker needs an explicit shutdown state machine tied to its delivery semantics. Stop intake first, allow bounded completion, release or checkpoint unfinished work, expose drain metrics, and test forced termination at each side-effect boundary.",
      correctedCode: "async def on_sigterm(worker, timeout=25):\n    await worker.stop_accepting()\n    unfinished = await worker.drain(timeout=timeout)\n    for task in unfinished:\n        await worker.requeue(task)\n    await worker.close()"
    },
    {
      id: "reliability-wall-clock-duration",
      title: "Clock adjustment corrupts timeout accounting",
      context: "The agent runs on hosts with NTP correction and uses measured duration to decide whether a dependency has exceeded its service-level budget.",
      code: "def timed_call(operation):\n    started = time.time()\n    result = operation()\n    elapsed = time.time() - started\n    return result, elapsed",
      question: "What timing primitive belongs in this review?",
      hint: "Wall time can jump forward or backward while the process is running.",
      answer: "time.time follows the adjustable wall clock, so elapsed can jump or become negative. Measure durations and deadlines with time.monotonic instead.",
      distractors: [
        wrong("Round both time.time values to whole seconds so small NTP corrections cannot change the reported duration while longer clock steps can still reverse or inflate the measurement.", "Rounding loses precision and does not prevent larger forward or backward wall-clock adjustments."),
        wrong("Use datetime.now with timezone information because aware datetimes are monotonic within one configured time zone, although timezone correctness and monotonic progression solve different problems.", "Timezone awareness fixes interpretation of timestamps, not wall-clock adjustments; datetime.now is still not monotonic."),
        wrong("Read time.time three times and use the median value locally so one clock jump is treated as an outlier.", "All readings use the same adjustable clock and a persistent correction can affect every sample." )
      ],
      correctIndex: 3,
      explanation: "Wall clocks represent civil time and are corrected. Monotonic clocks are designed for elapsed intervals and cannot move backward during the process lifetime.",
      principle: "Use wall-clock time for human and cross-system timestamps, and a monotonic source for local durations, timeout budgets, and deadlines. Keep those domains distinct in names and APIs, and test budget propagation rather than reconstructing elapsed time from log timestamps.",
      correctedCode: "def timed_call(operation):\n    started = time.monotonic()\n    result = operation()\n    elapsed = time.monotonic() - started\n    return result, elapsed"
    },
    {
      id: "reliability-ephemeral-receipt",
      title: "A local receipt is treated as durable",
      context: "The consumer runs in autoscaled containers whose writable filesystems disappear on rescheduling, and acknowledgement removes the source message permanently.",
      code: "def record_receipt(message, queue):\n    path = f\"/tmp/receipts/{message.id}.json\"\n    Path(path).write_text(message.body)\n    queue.ack(message)",
      question: "Which durability issue should block acknowledgement?",
      hint: "Ask whether the file survives container replacement and can be recovered by another instance.",
      answer: "Container-local disk is not durable shared storage, so a restart after ack loses the only receipt. Persist to a durable store successfully before acknowledging.",
      distractors: [
        wrong("Call os.fsync on the local file before ack so the receipt survives any container or node replacement, even though a replacement container cannot access that node-local filesystem after rescheduling.", "Fsync protects against buffered writes on the same filesystem; it cannot preserve an ephemeral volume after the environment is destroyed."),
        wrong("Write a second copy under another /tmp directory so one local path remains available if the first directory is cleaned, although neither copy is replicated or discoverable by another worker after failure.", "Both paths share the same ephemeral lifecycle and are unavailable to replacement instances."),
        wrong("Base64-encode message.body before writing so the local receipt is portable across filesystems and Python versions while the encoded file still disappears with the same ephemeral volume.", "Encoding changes representation but provides no durability, replication, or recovery ownership." )
      ],
      correctIndex: 0,
      explanation: "The acknowledgement establishes a durability claim the local file cannot meet. A successful durable write must precede ack, ideally with idempotent keys for redelivery.",
      principle: "Acknowledge asynchronous work only after the required effect crosses its declared durability boundary. Name the system of record, make writes idempotent, test the crash between write and acknowledgment, and never infer persistence from a successful write to ephemeral local storage.",
      correctedCode: "def record_receipt(message, queue, store):\n    store.put_if_absent(\n        key=f\"receipts/{message.id}.json\",\n        value=message.body,\n    )\n    queue.ack(message)"
    },
    {
      id: "reliability-empty-fallback",
      title: "An outage looks like a legitimate empty result",
      context: "The compliance dashboard treats an empty list as proof that an account has no active restrictions.",
      code: "def active_restrictions(account_id, client):\n    try:\n        return client.fetch_restrictions(account_id)\n    except ServiceError:\n        return []",
      question: "What reliability and safety concern is most important?",
      hint: "The caller cannot distinguish confirmed absence from failure to retrieve data.",
      answer: "The fallback converts dependency failure into a valid no-restrictions state, masking the outage and potentially failing open. Return an explicit unavailable result or safe stale data.",
      distractors: [
        wrong("Log the exception and keep returning [] because observability lets operators reconstruct which empty responses came from failures.", "Callers still act on a false valid state in real time; logs do not repair the contract or prevent fail-open decisions."),
        wrong("Retry once immediately and return [] only after the second failure so most transient incidents remain invisible to callers.", "An immediate retry may amplify load and the final ambiguous empty result still violates the safety contract."),
        wrong("Return None instead of [] without changing the response schema because Python callers will naturally treat both values as empty.", "If callers treat None as falsy, ambiguity remains; other callers may crash. The unavailable state needs an explicit typed contract." )
      ],
      correctIndex: 1,
      explanation: "A fallback is dangerous when it is indistinguishable from valid data and changes a safety decision. Degradation must preserve uncertainty and be observable.",
      principle: "Evaluate fallbacks by semantic safety, not merely availability: ask what business fact the substitute asserts and who can detect it. Represent unavailable or stale state explicitly, choose fail-open versus fail-closed deliberately, and emit metrics that distinguish degraded answers from genuine data.",
      correctedCode: "def active_restrictions(account_id, client, cache):\n    try:\n        return RestrictionResult.current(\n            client.fetch_restrictions(account_id)\n        )\n    except ServiceError:\n        cached = cache.last_known(account_id)\n        return RestrictionResult.unavailable(cached=cached)"
    },
    {
      id: "reliability-config-last-known-good",
      title: "Malformed remote config breaks every request",
      context: "The policy service publishes configuration independently of application deploys, and one bad update can reach the fleet within seconds.",
      code: "def evaluate(request, config_client):\n    raw = config_client.latest(\"policy\")\n    policy = Policy.parse(raw)\n    return policy.evaluate(request)",
      question: "Which configuration architecture limits fleet-wide blast radius?",
      hint: "Separate receiving a candidate version from activating it for serving traffic.",
      answer: "Parsing unvalidated latest config on each request couples all traffic to a bad publish. Validate candidates, activate atomically, and retain a last-known-good version.",
      distractors: [
        wrong("Catch parse errors and construct Policy() with library defaults so every request still receives a valid object, even if permissive defaults silently change safety behavior for the entire fleet.", "Silent defaults can change safety policy fleet-wide and conceal that the intended configuration was rejected."),
        wrong("Cache raw config for one minute in each process so malformed versions roll through the fleet more gradually.", "A time cache delays but does not validate activation, and eventually every process still adopts the bad candidate."),
        wrong("Retry config_client.latest until parsing succeeds because a malformed response is likely a transient network corruption.", "A validly delivered bad version is deterministic; retries add load and keep requests blocked without a safe serving version." )
      ],
      correctIndex: 2,
      explanation: "Configuration delivery and configuration activation need separate states. A validated immutable version can be swapped atomically while the serving path retains the prior good version on rejection.",
      principle: "Treat dynamic configuration as a production deployment with schema validation, semantic checks, staged exposure, rollback, and version observability. Never make the request path parse an untrusted latest value when a last-known-good serving snapshot can isolate publication failures.",
      correctedCode: "class PolicyProvider:\n    def refresh(self, raw, version):\n        candidate = Policy.parse(raw)\n        candidate.validate()\n        self._active = VersionedPolicy(version, candidate)\n\n    def evaluate(self, request):\n        return self._active.policy.evaluate(request)"
    },
    {
      id: "reliability-delete-after-archive",
      title: "Cleanup deletes data after a failed archive",
      context: "A retention job must archive regulated records to immutable storage and delete the source only after the archive is verified.",
      code: "def archive_then_delete(record, archive, database):\n    try:\n        archive.upload(record.id, record.payload)\n    finally:\n        database.delete(record.id)",
      question: "What recovery contract is violated here?",
      hint: "Finally runs after success, timeout, cancellation, and upload failure.",
      answer: "The finally block deletes the source even when archival failed or is ambiguous. Verify a durable idempotent archive, record completion, then conditionally delete.",
      distractors: [
        wrong("Move database.delete into an except block so deletion occurs only when archive.upload reports a failure, leaving no verified copy in the archive and reversing the required contract.", "That reverses the required ordering and guarantees loss precisely when no archive was created."),
        wrong("Keep finally but retry archive.upload three times before leaving the try block, because three failures prove the record is unarchivable and finally may delete after the last failure or ambiguous timeout.", "Bounded retries do not turn failure into archival success, and finally would still destroy the only source copy."),
        wrong("Delete first and reconstruct the record from application logs if archive.upload later reports an error.", "Logs are not the declared durable source, may omit payload data, and do not meet regulated recovery requirements." )
      ],
      correctIndex: 3,
      explanation: "Finally is unconditional cleanup, but deletion is a business transition allowed only after verified archival. Ambiguous upload outcomes also require idempotent reconciliation.",
      principle: "Destructive cleanup must follow a positively verified durable transition, never execute merely because an attempt finished. Use idempotent archive keys, persisted state, checksum or existence verification, conditional deletion, and a reconciliation path for ambiguous outcomes.",
      correctedCode: "def archive_then_delete(record, archive, database):\n    archive.put_if_absent(record.id, record.payload)\n    archive.verify(record.id, checksum(record.payload))\n    database.mark_archived(record.id)\n    database.delete_if_archived(record.id)"
    }
  ]
};
