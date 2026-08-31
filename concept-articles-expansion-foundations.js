export const CONCEPT_ARTICLES_EXPANSION_FOUNDATIONS = {
  "basics-strip-prefix": {
    title: "Exact prefixes are not character sets",
    intro: "Python's strip family removes any listed character repeatedly, while protocol schemes and identifiers usually require one exact prefix.",
    keyPoints: [
      "Use startswith plus removeprefix when malformed or missing prefixes must be rejected explicitly.",
      "Treat the credential after an authentication scheme as opaque, including its original case and edge characters."
    ],
    example: {
      code: `prefix = "Bearer "
if not header.startswith(prefix):
    raise InvalidScheme()
token = header.removeprefix(prefix)`,
      explanation: "The scheme is validated as a complete unit, and no legitimate token characters are trimmed."
    },
    reviewLens: "At every strip or lstrip argument, ask whether the author means characters, whitespace, or one exact protocol fragment."
  },
  "basics-bool-text": {
    title: "Truthiness is not Boolean text parsing",
    intro: "bool describes whether an object is empty or zero; it does not understand textual literals such as false, off, or no.",
    keyPoints: [
      "Define the accepted configuration vocabulary and reject unknown spellings rather than guessing their intent.",
      "Fail closed when a parsed flag controls deletion, permissions, billing, or another high-impact operation."
    ],
    example: {
      code: `value = raw_value.strip().lower()
if value not in {"true", "false"}:
    raise InvalidBoolean(value)
enabled = value == "true"`,
      explanation: "Both documented values receive distinct results, while misspellings become visible configuration failures."
    },
    reviewLens: "Trace the runtime type into each bool conversion and test the literal strings true and false separately."
  },
  "basics-except-or": {
    title: "Exception alternatives require a tuple",
    intro: "The expression A or B selects one truthy class before exception matching; it does not ask Python to match either type.",
    keyPoints: [
      "Write `except (A, B)` when the boundary can deliberately translate both exception types.",
      "Avoid broad fallback handlers that turn programming defects or shutdown signals into ordinary bad input."
    ],
    example: {
      code: `try:
    normalized = normalize(row)
except (ValueError, TypeError) as error:
    reject(row, reason=str(error))`,
      explanation: "Each expected conversion failure follows the same row-level recovery path without swallowing unrelated defects."
    },
    reviewLens: "Inspect exception clauses containing and or or, then verify one focused test for every error type named by the contract."
  },
  "basics-all-empty": {
    title: "Every check passed may mean no checks existed",
    intro: "all returns true for an empty iterable because no element disproves the predicate, a mathematical rule that can violate fail-closed policy.",
    keyPoints: [
      "State cardinality separately when a decision requires at least one piece of approval evidence.",
      "Test empty, single-pass, single-fail, and mixed collections at policy and authorization boundaries."
    ],
    example: {
      code: `checks = list(policy_checks)
approved = bool(checks) and all(
    check.passed for check in checks
)`,
      explanation: "The first condition proves evidence exists; the second proves none of that evidence failed."
    },
    reviewLens: "For all and any, say the empty result aloud and compare it with the business decision's safe default."
  },
  "basics-set-priority": {
    title: "Membership does not encode priority",
    intro: "A set answers whether a value exists, not which eligible value the product should prefer for routing or ownership.",
    keyPoints: [
      "Keep business ranking in an ordered tuple or configuration and use a set only for fast eligibility checks.",
      "Make the no-eligible-target outcome explicit instead of selecting an arbitrary or stale fallback."
    ],
    example: {
      code: `def select_region(healthy_regions):
    healthy = set(healthy_regions)
    for region in REGION_PRIORITY:
        if region in healthy:
            return region
    raise NoHealthyRegionError()`,
      explanation: "Selection follows documented policy while membership remains efficient and the failure state stays visible."
    },
    reviewLens: "Flag first, next, min, or max applied to collections whose ordering does not represent the intended business priority."
  },
  "basics-text-byte-limit": {
    title: "Transport limits apply to encoded bytes",
    intro: "Python strings contain Unicode text, while queues and protocols commonly enforce a limit on the encoded wire representation.",
    keyPoints: [
      "Encode with the receiving system's documented character encoding before measuring a byte limit.",
      "Name size values with units so character count, encoded bytes, and envelope bytes cannot be interchanged."
    ],
    example: {
      code: `body_bytes = message.encode("utf-8")
if len(body_bytes) > MAX_BODY_BYTES:
    raise PayloadTooLarge(len(body_bytes))`,
      explanation: "Emoji and accented characters now contribute their actual UTF-8 width to the enforced boundary."
    },
    reviewLens: "At every length check crossing a service boundary, confirm the exact representation measured by the receiver."
  },
  "basics-process-hash": {
    title: "Built-in hashes are process-local tools",
    intro: "Python may randomize string and byte hashes between interpreters, so built-in hash cannot define durable routing or storage placement.",
    keyPoints: [
      "Choose a deterministic, versioned digest and document the input encoding and bucket conversion.",
      "Keep cross-language test vectors so every producer calculates the same partition for representative identifiers."
    ],
    example: {
      code: `digest = hashlib.sha256(
    customer_id.encode("utf-8")
).digest()
partition = int.from_bytes(digest[:8], "big") % 16`,
      explanation: "The same identifier now maps consistently across workers, restarts, and supported implementations."
    },
    reviewLens: "Search durable cache keys, shards, and experiment assignments for hash and ask what stability the runtime guarantees."
  },
  "basics-bool-is-int": {
    title: "Python booleans are also integers",
    intro: "Because bool subclasses int, generic integer checks accept True as one and False as zero even when the domain forbids flags.",
    keyPoints: [
      "Exclude Boolean values explicitly when an API requires a genuine count, index, amount, or capacity.",
      "Exercise JSON true and false in validation tests because decoders produce Python bool objects automatically."
    ],
    example: {
      code: `if isinstance(value, bool) or not isinstance(value, int):
    raise TypeError("replicas must be an integer")
if value <= 0:
    raise ValueError("replicas must be positive")`,
      explanation: "Type and range are enforced independently, so True cannot silently request one replica."
    },
    reviewLens: "At numeric API boundaries, test bool inputs before trusting isinstance(value, int) as a complete contract check."
  },
  "naming-all-orders-page": {
    title: "All is a completeness guarantee",
    intro: "A function named all invites callers to skip pagination logic and trust that no matching record remains elsewhere.",
    keyPoints: [
      "Use all only when the implementation follows every continuation token through the terminal response.",
      "Otherwise expose a page object, its cursor, and a name that makes bounded retrieval unmistakable."
    ],
    example: {
      code: `def get_order_page(account_id, cursor=None):
    return repository.list_orders(
        account_id=account_id, cursor=cursor, limit=100
    )`,
      explanation: "The public contract now tells export callers that traversal remains their responsibility."
    },
    reviewLens: "Challenge all, complete, entire, and every in API names by locating the code that proves the terminal boundary."
  },
  "naming-base64-encrypted": {
    title: "Security words must describe real guarantees",
    intro: "Base64 changes representation without secrecy; calling its output encrypted can authorize unsafe logging, storage, and sharing decisions.",
    keyPoints: [
      "Reserve encrypted for an approved keyed construction with documented key ownership and threat assumptions.",
      "Encoding never lowers a value's sensitivity classification, even when the result no longer resembles the original."
    ],
    example: {
      code: `fingerprint = hashlib.sha256(
    token.encode("utf-8")
).hexdigest()[:12]
logger.info("token=%s", fingerprint)`,
      explanation: "Operators can correlate events without placing the reversible credential in routine logs."
    },
    reviewLens: "Trace values named safe, encrypted, anonymous, or sanitized back to the exact property their transformation establishes."
  },
  "naming-fresh-profile": {
    title: "Fresh describes a consistency contract",
    intro: "A caller may use fresh or current as proof that a recent restriction, payment, or configuration change is already visible.",
    keyPoints: [
      "Name cache-backed reads honestly and publish their maximum staleness when it affects decisions.",
      "Provide an explicit authoritative-read or invalidation path for security and support workflows."
    ],
    example: {
      code: `def cached_profile(user_id):
    return cache.get(user_id) or store.load(user_id)

def current_profile(user_id):
    return store.load(user_id)`,
      explanation: "Callers now choose performance or freshness deliberately instead of inferring behavior from hidden caching."
    },
    reviewLens: "For fresh, live, current, and authoritative names, follow cache, replica, and asynchronous update paths."
  },
  "naming-delete-disables": {
    title: "Account lifecycle verbs carry compliance meaning",
    intro: "Disable, archive, soft-delete, and erase represent different data and access outcomes even when the user interface says delete.",
    keyPoints: [
      "Name the exact state transition implemented and avoid reporting stronger completion than storage achieved.",
      "Route erasure requests through a verified workflow that covers replicas, backups, indexes, and audit requirements."
    ],
    example: {
      code: `def deactivate_account(account):
    account.active = False
    repository.save(account)

def erase_account(account_id):
    erasure_workflow.start(account_id)`,
      explanation: "Access revocation and data erasure become separate operations with independently verifiable outcomes."
    },
    reviewLens: "Map every lifecycle verb to the records retained, customer access allowed, and evidence produced after completion."
  },
  "naming-p99-average": {
    title: "Metric names are executable contracts",
    intro: "A dashboard label can make the wrong calculation look authoritative, especially when mean and tail latency move in different directions.",
    keyPoints: [
      "Include the actual statistic, population, and unit in metric and variable names.",
      "Validate SLO calculations with skewed samples where mean, median, and high percentiles clearly differ."
    ],
    example: {
      code: `p99_latency_ms = percentile(latencies_ms, 99)
metrics.gauge(
    "checkout.p99_latency_ms", p99_latency_ms
)`,
      explanation: "Both code and telemetry now describe the same tail-latency statistic used by the alert."
    },
    reviewLens: "Trace every percentile or average label backward to its aggregation rather than accepting a plausible variable name."
  },
  "naming-email-sent": {
    title: "Queued, sent, and delivered are different states",
    intro: "Asynchronous delivery crosses several acknowledgments, and each one proves less than the final customer outcome.",
    keyPoints: [
      "Name the latest confirmed transition rather than the outcome the workflow eventually hopes to achieve.",
      "Update audit and customer-visible status from worker and provider events, not the initial queue write."
    ],
    example: {
      code: `receipt_enqueued = email_queue.enqueue(receipt)
if receipt_enqueued:
    audit.log("receipt queued")
# Worker later records provider_accepted or failed.`,
      explanation: "Operational evidence remains aligned with the part of the delivery chain that actually acknowledged work."
    },
    reviewLens: "For asynchronous commands, list requested, accepted, processed, and externally completed states beside each Boolean name."
  },
  "naming-final-total": {
    title: "Stage names should mirror the money flow",
    intro: "Subtotal, estimated total, authorized amount, captured amount, and refunded amount are separate states with different financial meaning.",
    keyPoints: [
      "Reserve final for a value after every adjustment promised by that exact checkout contract.",
      "Carry cents or another currency unit in each monetary name while preserving the calculation stage."
    ],
    example: {
      code: `subtotal_cents = sum(
    item.price_cents for item in cart.items
)
final_total_cents = apply_adjustments(
    subtotal_cents, customer
)`,
      explanation: "A downstream reader can no longer mistake the pre-tax subtotal for the completed customer charge."
    },
    reviewLens: "Follow money variables through every adjustment and flag names that claim a later business state too early."
  },
  "naming-public-signed-url": {
    title: "Signed URLs are temporary bearer credentials",
    intro: "Anyone holding a signed URL may access its resource until expiry, but the URL neither makes the object public nor permanent.",
    keyPoints: [
      "Use names that reveal temporary signed access and return the expiry alongside the credential.",
      "Preserve the document's sensitivity in logs, analytics, browser history, and client-side persistence rules."
    ],
    example: {
      code: `expires_in_seconds = 300
temporary_signed_url = storage.create_signed_url(
    key, expires_seconds=expires_in_seconds
)`,
      explanation: "Both the bearer-like access mechanism and its limited lifetime are visible to downstream callers."
    },
    reviewLens: "Challenge public, secure, and permanent URL names by checking authentication, expiry, revocation, and safe renewal behavior."
  },
  "loops-previous-wraparound": {
    title: "Negative indexes can invent adjacency",
    intro: "Python index -1 selects the final element, so a previous-item lookup at index zero wraps rather than failing safely.",
    keyPoints: [
      "Start indexed neighbor scans only where every referenced neighbor exists in the intended direction.",
      "Prefer pairwise traversal when the requirement is expressed directly as consecutive element pairs."
    ],
    example: {
      code: `from itertools import pairwise

for previous, current in pairwise(events):
    if current.value < previous.value:
        alert(current)`,
      explanation: "The loop exposes only real chronological neighbors and naturally handles zero or one event."
    },
    reviewLens: "For every index plus or minus an offset, trace the first and final iteration using Python's negative-index rules."
  },
  "loops-nested-break": {
    title: "Break stops the nearest loop only",
    intro: "In nested traversal, a successful inner break resumes the next outer iteration unless another control path ends the search.",
    keyPoints: [
      "Return from a focused search function when one result and one side effect are the required outcome.",
      "Test several outer groups containing matches to prove that success cannot occur more than once."
    ],
    example: {
      code: `def assign(request, pools):
    for pool in pools:
        for worker in pool.workers:
            if worker.can_accept(request):
                worker.assign(request)
                return worker
    raise NoCapacityError()`,
      explanation: "The successful side effect and termination now share one branch at the function boundary."
    },
    reviewLens: "After each break in nested code, identify the exact next statement and whether another outer iteration can repeat work."
  },
  "loops-continue-no-progress": {
    title: "Continue must preserve forward progress",
    intro: "continue skips the remainder of the current body, including manual cursor or offset updates placed near the end.",
    keyPoints: [
      "Make one shared progress update reachable from every non-terminal branch whenever the structure allows it.",
      "Exercise invalid, filtered, retried, and empty records because exceptional paths most often bypass advancement."
    ],
    example: {
      code: `while offset < len(records):
    record = records[offset]
    if record.valid:
        process(record)
    else:
        quarantine(record)
    offset += 1`,
      explanation: "Both classification paths finish at the same increment, so neither can revisit the record forever."
    },
    reviewLens: "Mark every continue and confirm the state used by the loop condition changes before control reaches it again."
  },
  "loops-unflushed-tail": {
    title: "Buffered loops need a final flush",
    intro: "A full-batch branch handles steady-state throughput but says nothing about the legitimate partial buffer left at end of input.",
    keyPoints: [
      "Flush a non-empty remainder after traversal and avoid emitting an empty synthetic batch.",
      "Test zero, one, exact-batch, and batch-plus-one sizes to cover both boundaries and duplication."
    ],
    example: {
      code: `for event in events:
    batch.append(event)
    if len(batch) == batch_size:
        publish(batch)
        batch = []
if batch:
    publish(batch)`,
      explanation: "Complete batches keep their normal path, while the final partial batch is emitted exactly once."
    },
    reviewLens: "For every buffer reset inside a loop, inspect what happens to the buffer when iteration ends unexpectedly or normally."
  },
  "loops-poll-terminal-states": {
    title: "Polling is a bounded state machine",
    intro: "Waiting only for success turns stable failure or cancellation into endless work that consumes threads, processes, and provider quota.",
    keyPoints: [
      "Enumerate every documented terminal state and translate failures with their provider context intact.",
      "Use a monotonic deadline so clock adjustments cannot extend or prematurely shorten the waiting budget."
    ],
    example: {
      code: `def wait_for_job(job_id, timeout_seconds):
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        status = provider.status(job_id)
        if status in TERMINAL_STATUSES:
            return resolve(status)
        time.sleep(2)
    raise TimeoutError(job_id)`,
      explanation: "Success, failure, cancellation, and elapsed time now provide explicit exits from the polling loop."
    },
    reviewLens: "Write the provider's state graph beside each polling loop and locate an exit for every terminal node and deadline."
  },
  "loops-empty-candidates": {
    title: "Reduction loops need an empty-input policy",
    intro: "Seeding a best, earliest, or cheapest value from element zero assumes the collection contains at least one candidate.",
    keyPoints: [
      "Choose deliberately among a domain error, an optional result, or a documented default for empty input.",
      "Raise the domain outcome before indexing so operators receive actionable context rather than an incidental IndexError."
    ],
    example: {
      code: `def lowest_latency(candidates):
    if not candidates:
        raise NoEligibleRegionError()
    return min(
        candidates,
        key=lambda candidate: candidate.latency_ms,
    )`,
      explanation: "The failure contract is explicit, and the built-in reduction clearly states the selection key."
    },
    reviewLens: "Before every accumulator seeded from a collection, trace the empty case and verify that callers expect its result."
  },
  "loops-cap-after-action": {
    title: "Guard blast radius before the side effect",
    intro: "A quota checked after mutation can report a limit accurately while already changing one more object than the operator approved.",
    keyPoints: [
      "Place count, authorization, and budget guards before the action they are intended to constrain.",
      "Test zero, one, exactly-at-limit, and limit-plus-one inputs with observed side-effect counts."
    ],
    example: {
      code: `for account in islice(accounts, limit):
    restore_account(account)
    restored += 1`,
      explanation: "The iterable itself exposes no more than the authorized number of accounts to the mutating body."
    },
    reviewLens: "Read safety checks in execution order and identify whether the protected action has already happened when each guard runs."
  },
  "loops-negative-remaining": {
    title: "Nonzero is not the same as work remaining",
    intro: "Negative integers are truthy, so a fixed decrement that overshoots zero can turn a finite quantity loop into an infinite one.",
    keyPoints: [
      "Express direction with remaining greater than zero and prove that each iteration decreases it.",
      "Consume the actual tail amount instead of rounding work up and over-reserving customer capacity."
    ],
    example: {
      code: `remaining = requested
while remaining > 0:
    amount = min(chunk_size, remaining)
    reserve_capacity(amount)
    remaining -= amount`,
      explanation: "Partial final work reaches exactly zero without exceeding the requested capacity."
    },
    reviewLens: "For quantity loops, trace a value smaller than one chunk and another that is not evenly divisible by it."
  }
};
