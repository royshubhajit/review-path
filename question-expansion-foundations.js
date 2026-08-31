function wrong(text, feedback) {
  return { text, feedback };
}

export const QUESTION_EXPANSION_FOUNDATIONS = {
  1: [
    {
      id: "basics-strip-prefix",
      title: "A token prefix removed as characters",
      context: "The gateway accepts an Authorization header only when it begins with the exact scheme `Bearer `; the remaining token is opaque and case-sensitive.",
      code: "def bearer_token(header):\n    return header.strip(\"Bearer \")",
      question: "Which review prevents valid tokens from being corrupted?",
      hint: "Check whether str.strip removes one exact substring or a set of characters from both ends.",
      answer: "strip treats its argument as removable characters and can trim token data. Verify the exact prefix, then use removeprefix.",
      distractors: [
        wrong("Call header.strip() first and then split on whitespace, because surrounding spaces are the primary reason bearer tokens fail validation.", "Whitespace cleanup does not repair character-set stripping and may accept a header shape that the exact gateway contract intends to reject."),
        wrong("Replace strip with lstrip('Bearer ') so only the beginning of the header can lose matching characters while the opaque token suffix remains intact.", "lstrip still removes any run of the supplied characters rather than the exact scheme, so leading token characters can still be destroyed."),
        wrong("Lowercase the complete header before stripping so clients can use any capitalization for the Bearer scheme without changing parser behavior.", "Lowercasing the complete header also changes the case-sensitive token, potentially invalidating credentials even when the scheme is accepted.")
      ],
      correctIndex: 2,
      explanation: "strip('Bearer ') removes any of those characters repeatedly from both ends. A token beginning with B, e, a, r, or a space can be silently altered.",
      principle: "String trimming APIs operate on character sets, while protocol parsing usually requires an exact prefix or delimiter. At authentication boundaries, validate the complete scheme first and preserve the opaque credential byte-for-byte so a convenience method cannot corrupt or broaden accepted input.",
      correctedCode: "def bearer_token(header):\n    prefix = \"Bearer \"\n    if not header.startswith(prefix):\n        raise ValueError(\"invalid authorization scheme\")\n    return header.removeprefix(prefix)"
    },
    {
      id: "basics-bool-text",
      title: "The string false that becomes true",
      context: "Environment configuration supplies the lowercase strings `true` or `false`; enabling destructive cleanup must require an explicit true value.",
      code: "def cleanup_enabled(config):\n    return bool(config[\"cleanup_enabled\"])",
      question: "What is the primary production risk?",
      hint: "Evaluate bool on a non-empty string whose contents spell false.",
      answer: "bool('false') is True, so cleanup can run when disabled. Parse the documented strings explicitly and reject anything else.",
      distractors: [
        wrong("Use config.get('cleanup_enabled', False) so a missing setting becomes False while configured string values keep their current behavior.", "The dangerous configured value 'false' remains a non-empty string and therefore still evaluates as True under this proposal."),
        wrong("Normalize the setting with strip().lower() and then call bool so uppercase and whitespace variations share the same Boolean path.", "Normalization leaves both 'true' and 'false' non-empty, so bool still maps both documented values to True."),
        wrong("Compare the setting with the integer 1 because Boolean feature flags should use Python's numeric truth convention at configuration boundaries.", "The documented inputs are strings, so comparing them with an integer disables even the valid true setting and hides malformed values.")
      ],
      correctIndex: 0,
      explanation: "Python converts every non-empty string to True; it does not interpret the words inside the string as Boolean literals.",
      principle: "Conversion to bool answers whether an object is truthy, not whether text semantically means true. Parse configuration against a small explicit vocabulary and fail closed on unknown values, especially when the flag controls deletion, authorization, billing, or another irreversible action.",
      correctedCode: "def cleanup_enabled(config):\n    value = config[\"cleanup_enabled\"].strip().lower()\n    if value not in {\"true\", \"false\"}:\n        raise ValueError(\"cleanup_enabled must be true or false\")\n    return value == \"true\""
    },
    {
      id: "basics-except-or",
      title: "Two exception names but one is caught",
      context: "Malformed imports can raise either ValueError during conversion or TypeError when a required value has the wrong shape; both should become a row-level rejection.",
      code: "def import_row(row):\n    try:\n        return normalize(row)\n    except ValueError or TypeError:\n        return RejectedRow(row)",
      question: "Which comment catches the exception-handling defect?",
      hint: "Python evaluates the expression after except before matching the raised exception.",
      answer: "ValueError or TypeError evaluates to ValueError, so TypeError escapes and can abort the batch. Catch an exception tuple.",
      distractors: [
        wrong("Reverse the exception names to `TypeError or ValueError` so Python tests the more structural failure before the conversion failure.", "Reversing the names merely makes TypeError the single truthy class selected by or; ValueError would then escape instead."),
        wrong("Add a second bare except after this handler so any exception not selected by the or expression becomes a rejected row.", "A bare catch would also swallow shutdown and programming failures, obscuring defects far beyond the two documented row errors."),
        wrong("Catch Exception once and inspect error.__class__.__name__ against the two expected names before returning the rejected row.", "String-based class checks are unnecessary and fragile when Python directly supports a tuple of exception types in the handler.")
      ],
      correctIndex: 3,
      explanation: "Exception alternatives use tuple syntax. Boolean or chooses its first truthy operand here, and exception classes are truthy objects.",
      principle: "The syntax for matching several exception types is `except (A, B)`, not a Boolean expression. Catch only failures the current boundary can translate meaningfully, preserve unexpected defects, and verify the batch behavior with one example of every promised row-level error.",
      correctedCode: "def import_row(row):\n    try:\n        return normalize(row)\n    except (ValueError, TypeError):\n        return RejectedRow(row)"
    },
    {
      id: "basics-all-empty",
      title: "An empty approval list passes",
      context: "A deployment may proceed only after the policy service returns at least one required check and every returned check has passed.",
      code: "def approved(checks):\n    return all(check.passed for check in checks)",
      question: "What edge case should block release?",
      hint: "Evaluate all on an empty iterable and compare that result with the business contract.",
      answer: "all([]) is True, so a missing policy response approves deployment. Require a non-empty collection as well as all checks passing.",
      distractors: [
        wrong("Replace all with any so the function returns False for an empty response and accepts deployment when one policy check succeeds.", "That fixes emptiness by weakening the main rule: one passing check could then mask another required check that failed."),
        wrong("Convert checks to a set before calling all so duplicate policy responses cannot make an empty or partial approval appear complete.", "Deduplication neither establishes that required checks exist nor changes the vacuous True result for an empty collection."),
        wrong("Add a default generator item of True so all always evaluates at least one Boolean value even when the service returns no checks at all.", "A synthetic passing item preserves the unsafe empty-input approval instead of proving that the policy service supplied evidence.")
      ],
      correctIndex: 1,
      explanation: "all uses vacuous truth and returns True when no element fails, including when there are no elements at all.",
      principle: "Built-ins such as all and any have precise empty-input identities that may not match a business decision. When absence of evidence must fail closed, encode the cardinality requirement separately and test empty, one-pass, one-fail, and mixed collections.",
      correctedCode: "def approved(checks):\n    checks = list(checks)\n    return bool(checks) and all(check.passed for check in checks)"
    },
    {
      id: "basics-set-priority",
      title: "A set chooses the primary region",
      context: "Routing policy requires `us-central1` when available, then `us-east1`, then any explicitly ordered fallback configured by operators.",
      code: "def primary_region(healthy_regions):\n    return next(iter(set(healthy_regions)))",
      question: "Which review protects deterministic routing?",
      hint: "Ask whether set iteration represents the product's priority order across processes and inputs.",
      answer: "A set removes ordering, so the selected region does not follow policy. Apply an explicit priority list and verify a fallback exists.",
      distractors: [
        wrong("Sort the set alphabetically and choose its first entry because lexical order gives every process the same primary region during each deployment.", "Alphabetical order is deterministic but does not encode the stated business preference for us-central1 before us-east1."),
        wrong("Convert healthy_regions to a tuple before building the set so insertion order is frozen before duplicate regions are removed in every worker.", "The tuple preserves its own order, but converting it to a set still discards that order as a policy guarantee."),
        wrong("Cache the first value returned by this function so all later requests in the same process keep a stable primary region for subsequent traffic.", "Caching stabilizes an arbitrary initial choice and can keep routing to a region after it is no longer healthy.")
      ],
      correctIndex: 0,
      explanation: "Set iteration is not a priority mechanism. Even a stable result in one run does not prove that it matches the required routing order.",
      principle: "Unordered collections express membership, not precedence. When the first selected item affects traffic, ownership, or customer experience, encode the ranking in ordered domain data and test both the preferred path and the no-eligible-target failure.",
      correctedCode: "REGION_PRIORITY = (\"us-central1\", \"us-east1\")\n\ndef primary_region(healthy_regions):\n    healthy = set(healthy_regions)\n    for region in REGION_PRIORITY:\n        if region in healthy:\n            return region\n    raise NoHealthyRegionError()"
    },
    {
      id: "basics-text-byte-limit",
      title: "Characters mistaken for payload bytes",
      context: "The queue rejects message bodies larger than 256 UTF-8 bytes, and customer text may contain accented characters or emoji.",
      code: "def fits_queue(message):\n    return len(message) <= 256",
      question: "What boundary mismatch should the reviewer identify?",
      hint: "Compare the length of a Python string with the length of its UTF-8 encoding.",
      answer: "len(message) counts Unicode characters, not encoded bytes. Measure len(message.encode('utf-8')) against the queue limit.",
      distractors: [
        wrong("Divide the character limit by four because every Unicode character occupies four bytes when Python sends it as UTF-8.", "UTF-8 is variable-width, so a fixed division rejects much valid text and still fails to measure the actual encoded payload."),
        wrong("Normalize message with casefold before len so accented characters and ASCII characters use a comparable representation.", "Case normalization is unrelated to byte size and can alter customer content without establishing the transport payload length."),
        wrong("Count message.encode('ascii', errors='ignore') so unsupported characters contribute zero bytes instead of exceeding the queue contract.", "Ignoring characters measures a different, lossy payload and could approve a message whose real UTF-8 body remains oversized.")
      ],
      correctIndex: 2,
      explanation: "Python string length counts Unicode code points. UTF-8 uses one to four bytes for each code point, so character count can understate transport size.",
      principle: "Validate a limit in the representation and unit enforced by the receiving system. Text length, UTF-8 bytes, compressed bytes, and wire-envelope bytes are different quantities, so name and test the exact boundary before submitting customer data.",
      correctedCode: "def fits_queue(message):\n    message_bytes = message.encode(\"utf-8\")\n    return len(message_bytes) <= 256"
    },
    {
      id: "basics-process-hash",
      title: "A process hash used for durable sharding",
      context: "Workers must route the same customer ID to the same one of sixteen durable partitions after deploys and independent process restarts.",
      code: "def partition_for(customer_id):\n    return hash(customer_id) % 16",
      question: "Which concern has the largest operational impact?",
      hint: "Consider whether Python promises one string hash value across separate interpreter processes.",
      answer: "Python string hashes vary across processes, so customers can move partitions after restart. Use a documented stable digest.",
      distractors: [
        wrong("Call abs(hash(customer_id)) before the modulo so negative string hashes cannot produce a different partition on another worker.", "Modulo already returns a valid non-negative bucket here, while abs does nothing to make the randomized hash stable across processes."),
        wrong("Increase the partition count to a power of two larger than sixteen so randomized hash values collide less often during a deployment.", "More buckets change capacity and remap data, but every process can still calculate a different bucket for the same customer ID."),
        wrong("Store the first hash value in a module dictionary so repeated requests remain on one partition for the lifetime of each worker.", "Per-process caching preserves different answers on different workers and loses the mapping on restart, violating durable routing.")
      ],
      correctIndex: 1,
      explanation: "Python intentionally randomizes hashes for strings and bytes by default. The built-in hash is suitable for in-process tables, not a cross-process routing contract.",
      principle: "Never persist or distribute decisions based on an implementation hash whose stability is not guaranteed. Choose a versioned, deterministic digest for sharding, document its encoding and bucket calculation, and verify identical vectors across languages and process restarts.",
      correctedCode: "import hashlib\n\ndef partition_for(customer_id):\n    digest = hashlib.sha256(customer_id.encode(\"utf-8\")).digest()\n    return int.from_bytes(digest[:8], \"big\") % 16"
    },
    {
      id: "basics-bool-is-int",
      title: "A Boolean passes integer validation",
      context: "The API accepts a positive integer replica count; JSON booleans must be rejected rather than interpreted as one or zero replicas.",
      code: "def validate_replicas(value):\n    if not isinstance(value, int):\n        raise TypeError(\"replicas must be an integer\")\n    return value > 0",
      question: "What Python type relationship makes this validation unsafe?",
      hint: "Check isinstance(True, int) before considering the positive-number comparison.",
      answer: "bool subclasses int, so True passes and becomes one replica. Reject Boolean values explicitly before accepting integers.",
      distractors: [
        wrong("Replace isinstance with int(value) so numeric strings, booleans, and integers all follow one conversion path before validation.", "Conversion broadens the contract and still maps True to 1, exactly the silent Boolean interpretation the API forbids."),
        wrong("Check value >= 1 without a type guard because Python raises naturally when a non-numeric JSON value reaches the comparison.", "True still compares as 1, while error details for other inputs become incidental rather than enforcing the documented API type."),
        wrong("Require type(value).__name__ == 'int' so subclasses and values from compatible integer libraries are always rejected by name.", "A name string can work for the built-in case but is brittle; an explicit Boolean exclusion states the exceptional Python relationship directly.")
      ],
      correctIndex: 3,
      explanation: "bool is a subclass of int in Python. True behaves numerically as 1 and False as 0 in many operations and type checks.",
      principle: "A broad numeric type check may accept domain values that share Python's implementation hierarchy but not the API's meaning. Validate the business type deliberately, reject booleans when they are not quantities, and cover JSON true and false in contract tests.",
      correctedCode: "def validate_replicas(value):\n    if isinstance(value, bool) or not isinstance(value, int):\n        raise TypeError(\"replicas must be an integer\")\n    if value <= 0:\n        raise ValueError(\"replicas must be positive\")\n    return value"
    }
  ],
  2: [
    {
      id: "naming-all-orders-page",
      title: "A first page named all orders",
      context: "The repository API returns at most one hundred orders and a continuation token; the nightly compliance export relies on its caller to traverse every page.",
      code: "def get_all_orders(account_id):\n    page = repository.list_orders(account_id, limit=100)\n    return page.orders",
      question: "Which naming contract creates the primary data-loss risk?",
      hint: "Compare the completeness promised by all with what one paginated request proves.",
      answer: "get_all_orders promises completeness but returns one page. Fetch every page or rename it get_order_page and expose the cursor.",
      distractors: [
        wrong("Rename repository.list_orders to repository.find_orders because find better communicates that storage performs a filtered query.", "The lower-level verb does not fix the public function's false completeness promise or expose the missing continuation token."),
        wrong("Rename account_id to customer_account_id so export callers cannot confuse this identifier with an internal billing account.", "Identifier precision may help elsewhere, but the compliance loss comes from a function named all that silently truncates results."),
        wrong("Rename page.orders to first_orders before returning it so the local variable shows which records were loaded from storage.", "A local rename is invisible to callers, who still trust get_all_orders to return the complete account history.")
      ],
      correctIndex: 1,
      explanation: "The word all is an externally visible completeness guarantee. The implementation has evidence only for the first bounded page.",
      principle: "Names such as all, complete, and final are strong contracts, not stylistic flourishes. Use them only after the code proves completeness, or expose pagination explicitly so callers cannot unknowingly omit customer, financial, or compliance records.",
      correctedCode: "def get_order_page(account_id, cursor=None):\n    return repository.list_orders(\n        account_id=account_id, cursor=cursor, limit=100\n    )"
    },
    {
      id: "naming-base64-encrypted",
      title: "Base64 described as encryption",
      context: "Support tooling displays this value to operators who assume anything named encrypted can be stored in routine diagnostic logs.",
      code: "def encrypted_token(token):\n    return base64.b64encode(token.encode()).decode()",
      question: "What must the review correct before release?",
      hint: "Ask whether the transformation provides confidentiality or only another text representation.",
      answer: "Base64 is reversible encoding, not encryption. Do not imply confidentiality; remove token logging and use approved encryption if storage is required.",
      distractors: [
        wrong("Rename the function encoded_token and keep logging its output because the new name accurately warns operators that decoding is possible.", "Accurate naming is necessary, but it does not make a credential safe for diagnostic logs or reduce the disclosure impact."),
        wrong("Call b64encode twice so the resulting token is less recognizable to operators and accidental log readers.", "Repeated reversible encoding adds no confidentiality; anyone can decode both layers and recover the original credential."),
        wrong("Rename the parameter secret_token so reviewers understand the source is sensitive even though the return remains called encrypted.", "The parameter becomes clearer, but the return name still makes a false security guarantee and invites unsafe handling.")
      ],
      correctIndex: 3,
      explanation: "Base64 preserves all original information and requires no key to reverse. The security-bearing name encourages callers to treat exposed credentials as protected.",
      principle: "Names that claim encrypted, anonymized, sanitized, or safe must correspond to a verified security property. When the code only encodes or formats data, use an honest name and retain the original sensitivity classification throughout logging, storage, and transport.",
      correctedCode: "def token_fingerprint(token):\n    return hashlib.sha256(token.encode()).hexdigest()[:12]\n\n# Log only the non-reversible fingerprint; do not log the token."
    },
    {
      id: "naming-fresh-profile",
      title: "Cached data called fresh",
      context: "The cache may retain a profile for fifteen minutes, while support agents use the result to confirm whether a just-completed account restriction is active.",
      code: "def fresh_profile(user_id):\n    cached = profile_cache.get(user_id)\n    return cached or profile_store.load(user_id)",
      question: "Which name could cause an unsafe operational decision?",
      hint: "Read fresh as a consistency guarantee, then follow the cache-hit path.",
      answer: "fresh_profile can return fifteen-minute-old data. Rename it cached_profile, or bypass/invalidate the cache when callers require current state.",
      distractors: [
        wrong("Rename cached to existing_profile so the local value describes a profile that was already available before the authoritative store lookup began.", "That local rename does not correct the public freshness promise on which support and security workflows rely."),
        wrong("Rename profile_store.load to profile_store.fetch because fetch implies a network read and therefore communicates stronger freshness to every caller.", "A lower-level verb does not change the cache-hit path, which still returns stale data without invoking the store."),
        wrong("Rename user_id to profile_owner_id so readers understand that the identifier selects the owner of the returned record.", "The identifier becomes more descriptive, but callers can still misinterpret a cached result as current account state.")
      ],
      correctIndex: 0,
      explanation: "The function's strongest word is contradicted by its normal cache path. A caller cannot infer the fifteen-minute consistency window from the signature.",
      principle: "Fresh, current, authoritative, and live communicate consistency guarantees. If a function can serve cached or replicated state, make that boundary visible in its name or return metadata, and provide a deliberate authoritative-read path for high-risk decisions.",
      correctedCode: "def cached_profile(user_id):\n    cached = profile_cache.get(user_id)\n    return cached or profile_store.load(user_id)\n\ndef current_profile(user_id):\n    return profile_store.load(user_id)"
    },
    {
      id: "naming-delete-disables",
      title: "Delete means disable",
      context: "Privacy operations call this function for erasure requests, while the implementation only prevents future sign-in and retains personal data indefinitely.",
      code: "def delete_account(account):\n    account.active = False\n    repository.save(account)",
      question: "What naming issue has the highest customer impact?",
      hint: "Compare the irreversible lifecycle action promised by delete with the state transition performed here.",
      answer: "delete_account performs deactivation, not erasure. Rename it deactivate_account and route deletion requests to a verified data-erasure workflow.",
      distractors: [
        wrong("Rename account.active to account.not_deleted so setting it to False directly expresses the lifecycle transition used by this function and its callers.", "That field name still conflates access state with data erasure and could make retained personal data look deleted."),
        wrong("Rename repository.save to repository.delete because the account becomes inaccessible to normal users after the state change.", "Renaming persistence cannot turn an update into erasure and would make the storage contract dangerously misleading."),
        wrong("Rename delete_account to archive_account because archived records conventionally remain available for every internal operational and compliance purpose.", "Archive may describe retention better, but the stated implementation is an access deactivation and needs a separate compliant erasure path.")
      ],
      correctIndex: 2,
      explanation: "Callers can reasonably treat delete as proof that customer data is gone. The code changes only an access flag and persists the same record.",
      principle: "Lifecycle verbs such as deactivate, archive, soft-delete, and erase carry different customer and compliance promises. Choose the precise transition, then verify that APIs, audit events, and operational runbooks do not report a stronger outcome than storage actually achieved.",
      correctedCode: "def deactivate_account(account):\n    account.active = False\n    repository.save(account)\n\ndef erase_account(account_id):\n    erasure_workflow.start(account_id)"
    },
    {
      id: "naming-p99-average",
      title: "An average stored as p99 latency",
      context: "The value drives an SLO alert intended to detect tail latency that affects the slowest one percent of customer requests.",
      code: "p99_latency_ms = sum(latencies_ms) / len(latencies_ms)\nmetrics.gauge(\"checkout.p99_ms\", p99_latency_ms)",
      question: "Which review protects the reliability signal?",
      hint: "A name cannot turn an arithmetic mean into a percentile statistic.",
      answer: "The value is a mean but its name and metric claim p99. Compute the percentile, or rename both outputs if average is intended.",
      distractors: [
        wrong("Rename latencies_ms to p99_samples_ms because every element contributes to the percentile alert calculated below.", "Renaming the input samples does not change the arithmetic mean into the tail percentile required by the SLO."),
        wrong("Rename the metric to checkout.latency_ms but keep p99_latency_ms locally so dashboards can choose their own aggregation later.", "The emitted gauge still contains a precomputed mean, while the local name continues to mislead reviewers and future callers."),
        wrong("Rename p99_latency_ms to typical_latency_ms because an average is the most typical latency across a large request population today.", "Typical is itself ambiguous and the existing metric still advertises p99, so alert consumers continue receiving the wrong statistic.")
      ],
      correctIndex: 3,
      explanation: "The identifier and metric encode a statistical contract that the calculation does not satisfy, masking the exact long-tail behavior the alert should surface.",
      principle: "Metric names must state the statistic, population, and unit actually computed. A plausible label can make incorrect telemetry look trustworthy, so reviewers should trace every SLO signal back through aggregation and test it with a skewed sample.",
      correctedCode: "p99_latency_ms = percentile(latencies_ms, 99)\nmetrics.gauge(\"checkout.p99_ms\", p99_latency_ms)"
    },
    {
      id: "naming-email-sent",
      title: "Queued email reported as sent",
      context: "The API response and audit log tell support that a receipt reached the customer, but enqueueing only guarantees acceptance by an internal worker queue.",
      code: "email_sent = email_queue.enqueue(receipt)\nif email_sent:\n    audit.log(\"receipt sent\")",
      question: "What semantic gap should block this status reporting?",
      hint: "Separate command acceptance from delivery by the downstream provider.",
      answer: "enqueue success proves only queued, not sent or delivered. Name it receipt_enqueued and record later delivery states from worker/provider events.",
      distractors: [
        wrong("Rename email_queue to delivery_queue so a successful enqueue naturally means the receipt entered the complete delivery system.", "Entering a delivery system is still not evidence that the provider accepted or the customer received the message."),
        wrong("Rename the audit text to 'receipt processing' while retaining email_sent because only human-readable logs need precise status wording.", "The misleading Boolean can still drive API responses and control flow, so correcting one log string is insufficient."),
        wrong("Rename receipt to outbound_email so reviewers can distinguish the message from receipts stored in the billing database.", "The payload name improves domain clarity but does not repair the false claim that queue acceptance equals a sent outcome.")
      ],
      correctIndex: 1,
      explanation: "A successful queue write establishes one intermediate state. Delivery has additional worker and provider transitions that can fail asynchronously.",
      principle: "Distributed operations need names for each confirmed state: requested, queued, provider-accepted, delivered, or failed. Do not collapse an early acknowledgment into a final customer outcome, because retries, support actions, and audit evidence depend on that distinction.",
      correctedCode: "receipt_enqueued = email_queue.enqueue(receipt)\nif receipt_enqueued:\n    audit.log(\"receipt queued\")\n# The worker records sent or failed after the provider response."
    },
    {
      id: "naming-final-total",
      title: "A preliminary amount called final",
      context: "Checkout renders this variable before a later step applies regional tax and a customer-specific promotion, and analytics records it as collected revenue.",
      code: "def checkout_total(cart, customer):\n    final_total_cents = sum(item.price_cents for item in cart.items)\n    return apply_tax_and_discount(final_total_cents, customer)",
      question: "Which naming correction reduces downstream billing errors?",
      hint: "Follow whether any calculation after this assignment can still change the amount.",
      answer: "This value is only a subtotal. Name it subtotal_cents and reserve final_total_cents for the completed amount.",
      distractors: [
        wrong("Rename cart.items to billable_items so reviewers know every item contributes to the amount before tax and discount processing.", "That collection name may be useful, but it does not stop callers from treating the intermediate total as the final charge."),
        wrong("Rename apply_tax_and_discount to finalize because the verb alone makes the returned amount's later transformation obvious.", "A stronger function verb does not correct the already misleading local value that analytics or future code may consume early."),
        wrong("Rename final_total_cents to gross_total_cents because gross commonly means the amount after all taxes and discounts are applied.", "Gross has inconsistent domain meanings and still overstates the plainly pre-tax, pre-discount value shown by this calculation.")
      ],
      correctIndex: 2,
      explanation: "The word final asserts that no later adjustment remains, yet the next call can change the value before the actual customer charge.",
      principle: "Stage names such as subtotal, estimated, authorized, captured, and final should mirror the business state machine. Preserve those distinctions through variables and return types so an intermediate value cannot be reported, persisted, or charged as a completed outcome.",
      correctedCode: "def checkout_total(cart, customer):\n    subtotal_cents = sum(item.price_cents for item in cart.items)\n    final_total_cents = apply_tax_and_discount(subtotal_cents, customer)\n    return final_total_cents"
    },
    {
      id: "naming-public-signed-url",
      title: "A signed private URL called public",
      context: "The storage URL grants temporary access to a private payroll document and expires after five minutes; clients currently persist it as a durable public link.",
      code: "def payroll_download(payroll_key):\n    public_url = storage.create_signed_url(\n        payroll_key, expires_seconds=300\n    )\n    return {\"download_url\": public_url}",
      question: "What contract should the names communicate?",
      hint: "The URL is neither publicly accessible without its signature nor durable after its expiry.",
      answer: "public_url implies open, durable access. Name it temporary_signed_url and expose expiry so clients know it is sensitive and renewable.",
      distractors: [
        wrong("Rename payroll_key to private_payroll_key because the input name should carry the document's access classification.", "That is helpful defense in depth, but the returned URL still hides both bearer-like sensitivity and five-minute expiry."),
        wrong("Rename download_url to secure_url because the storage service signs the link before returning it to the client.", "Secure is vague and still omits the expiry and credential-like nature that determine safe client handling."),
        wrong("Rename expires_seconds to ttl because common infrastructure terminology makes the five-minute lifetime self-explanatory to API clients.", "The internal argument becomes shorter, but API clients never see it and still receive a misleading durable download_url field.")
      ],
      correctIndex: 0,
      explanation: "A signed URL is a temporary bearer credential. Calling it public encourages persistence and sharing while hiding the recovery path after expiration.",
      principle: "Names at trust boundaries should expose both sensitivity and lifetime. For temporary credentials and expiring resources, return explicit expiry metadata and avoid words such as public or permanent unless the underlying access contract truly provides them.",
      correctedCode: "def payroll_download(payroll_key):\n    expires_seconds = 300\n    temporary_signed_url = storage.create_signed_url(\n        payroll_key, expires_seconds=expires_seconds\n    )\n    return {\n        \"temporary_signed_url\": temporary_signed_url,\n        \"expires_in_seconds\": expires_seconds,\n    }"
    }
  ],
  3: [
    {
      id: "loops-previous-wraparound",
      title: "The first item compares with the last",
      context: "Events arrive in chronological order, and an alert should fire only when a later event regresses relative to its immediate predecessor.",
      code: "def regressions(events):\n    alerts = []\n    for index in range(len(events)):\n        if events[index].value < events[index - 1].value:\n            alerts.append(events[index])\n    return alerts",
      question: "Which boundary creates a false alert?",
      hint: "In Python, inspect which element index -1 selects during the first iteration.",
      answer: "At index 0, index -1 selects the final event, creating a wraparound comparison. Start at 1 and compare adjacent items.",
      distractors: [
        wrong("Stop the range at len(events) - 1 so the final event cannot be compared with an element outside the collection.", "The current previous index is valid for every iteration; shortening the stop drops a real final comparison but keeps the first wraparound."),
        wrong("Use abs(index - 1) for the previous position so the first event compares with index 1 rather than wrapping to the sequence end.", "That compares the first and second events in reverse chronology and then compares them again during the next iteration."),
        wrong("Sort events by value before the loop so each item is guaranteed not to regress relative to its immediate predecessor.", "Sorting by the measured value destroys chronological evidence and guarantees away the production condition the function must detect.")
      ],
      correctIndex: 0,
      explanation: "Python negative indexes wrap from the end of a sequence. The first loop iteration therefore invents adjacency between the first and final events.",
      principle: "A loop that references neighbors must establish which iterations have every required neighbor. Trace the first and last index explicitly, preserve domain ordering, and prefer pairwise traversal when it makes adjacency impossible to misstate.",
      correctedCode: "from itertools import pairwise\n\ndef regressions(events):\n    return [\n        current\n        for previous, current in pairwise(events)\n        if current.value < previous.value\n    ]"
    },
    {
      id: "loops-nested-break",
      title: "Break exits only the inner search",
      context: "Each request must be assigned to the first eligible worker across all pools, then the search must stop to prevent duplicate processing.",
      code: "def assign(request, pools):\n    for pool in pools:\n        for worker in pool.workers:\n            if worker.can_accept(request):\n                worker.assign(request)\n                break",
      question: "What control-flow bug can duplicate customer work?",
      hint: "After break executes, identify which loop continues with the next value.",
      answer: "break exits only the worker loop, so later pools may assign the request again. Return after the first assignment or track completion explicitly.",
      distractors: [
        wrong("Move break one indentation level left so it runs after every pool, ensuring only the first pool is ever considered for assignment.", "That stops searching even when the first pool has no eligible worker, leaving requests unassigned despite later capacity."),
        wrong("Replace break with continue so the loop immediately advances after a successful assignment without executing more code for that worker.", "continue advances the same inner loop and can assign the request to several additional eligible workers in the current pool."),
        wrong("Reverse pools before searching so the most recently configured pool receives the request and duplicate assignments become less likely.", "Search order may change which worker wins, but the outer loop still continues and can create one assignment in every eligible pool.")
      ],
      correctIndex: 2,
      explanation: "A break statement affects only the nearest enclosing loop. The outer pool loop resumes and repeats the side effect when it finds another eligible worker.",
      principle: "For nested searches with a single required side effect, make successful termination visible at the function or abstraction boundary. Tests should include no match, one match, and matches in several outer groups to prove both completeness and uniqueness.",
      correctedCode: "def assign(request, pools):\n    for pool in pools:\n        for worker in pool.workers:\n            if worker.can_accept(request):\n                worker.assign(request)\n                return worker\n    raise NoCapacityError(request.id)"
    },
    {
      id: "loops-continue-no-progress",
      title: "An invalid record freezes the loop",
      context: "A worker scans an in-memory sequence by offset; invalid records should be quarantined and processing must continue to later records.",
      code: "def process_records(records):\n    offset = 0\n    while offset < len(records):\n        record = records[offset]\n        if not record.valid:\n            quarantine(record)\n            continue\n        process(record)\n        offset += 1",
      question: "Which path violates the loop's progress invariant?",
      hint: "Trace offset after the first invalid record reaches continue.",
      answer: "continue bypasses offset advancement, so the same invalid record is quarantined forever. Advance exactly once on every iteration path.",
      distractors: [
        wrong("Change continue to break so one invalid record terminates cleanly instead of consuming worker capacity indefinitely.", "Termination avoids the spin but silently abandons every valid record after the first invalid one, contradicting the processing contract."),
        wrong("Delete the invalid record before continue so the next record shifts into the same offset and progress occurs without incrementing.", "Mutating the input introduces ownership and observability risks when a simple unconditional increment can preserve the source sequence."),
        wrong("Increment offset only inside quarantine because valid records already advance through the existing statement after process.", "That can work locally, but duplicating progress across branches makes future exits easy to miss; one shared advancement is the safer invariant." )
      ],
      correctIndex: 1,
      explanation: "continue jumps directly to the condition check. Because offset remains unchanged, the worker revisits the same record and repeats quarantine indefinitely.",
      principle: "Every non-terminal path through a manually controlled loop must advance the state used by its condition. Place progress in one shared location when possible, then test exceptional branches to prove they cannot spin, duplicate side effects, or starve later work.",
      correctedCode: "def process_records(records):\n    offset = 0\n    while offset < len(records):\n        record = records[offset]\n        if not record.valid:\n            quarantine(record)\n        else:\n            process(record)\n        offset += 1"
    },
    {
      id: "loops-unflushed-tail",
      title: "The final partial batch disappears",
      context: "The producer must publish every event in batches of one hundred; most daily workloads are not exact multiples of the batch size.",
      code: "def publish_all(events):\n    batch = []\n    for event in events:\n        batch.append(event)\n        if len(batch) == 100:\n            publish(batch)\n            batch = []",
      question: "What boundary case causes silent data loss?",
      hint: "Trace 101 events and inspect the buffer after the loop terminates.",
      answer: "Only full batches are published; the final one to ninety-nine events remain buffered. Publish a non-empty tail after the loop.",
      distractors: [
        wrong("Change the condition to len(batch) <= 100 so each newly appended event is published before the buffer can exceed its limit.", "That publishes growing overlapping batches and duplicates nearly every event instead of preserving one publish per event."),
        wrong("Pad the final batch with None values until its length reaches one hundred so the existing in-loop publication rule handles it automatically.", "The loop has already ended before padding occurs, and publishing fake events would violate the downstream event contract."),
        wrong("Set batch_size to a divisor of the expected daily event count so production normally ends on a complete batch boundary.", "Workload counts vary and zero-event or partial days remain valid; correctness cannot depend on an operational coincidence.")
      ],
      correctIndex: 3,
      explanation: "The only publish call is guarded by equality with one hundred. Loop termination leaves a legitimate partial buffer with no finalization path.",
      principle: "Buffered loops need both a full-buffer path and an end-of-input flush. Test zero, one, exactly one batch, and one-over-a-batch inputs so the tail cannot disappear or be emitted twice during later refactoring.",
      correctedCode: "def publish_all(events):\n    batch = []\n    for event in events:\n        batch.append(event)\n        if len(batch) == 100:\n            publish(batch)\n            batch = []\n    if batch:\n        publish(batch)"
    },
    {
      id: "loops-poll-terminal-states",
      title: "A failed job is polled forever",
      context: "The provider reports `pending`, `running`, `succeeded`, `failed`, or `cancelled`; failed and cancelled jobs never transition to succeeded.",
      code: "def wait_for_job(job_id):\n    status = provider.status(job_id)\n    while status != \"succeeded\":\n        time.sleep(2)\n        status = provider.status(job_id)\n    return status",
      question: "Which missing boundary threatens worker availability?",
      hint: "List every terminal state, not only the one successful outcome.",
      answer: "Failed and cancelled are terminal, yet this loop polls them forever. Stop on every terminal state and add a timeout.",
      distractors: [
        wrong("Poll every thirty seconds instead of two so permanently failed jobs consume fewer provider requests while awaiting success.", "A slower infinite loop remains infinite, holds worker capacity longer, and still ignores explicit terminal failure states."),
        wrong("Return the most recent status after one hundred polls so every job receives the same fixed observation window.", "A cap limits damage but hides elapsed-time policy and still fails to translate known failed or cancelled outcomes immediately."),
        wrong("Catch provider status errors and retain the previous status so temporary network failures cannot terminate the waiting loop.", "Error resilience may be needed, but preserving state without terminal handling or a deadline can make the loop even less bounded." )
      ],
      correctIndex: 2,
      explanation: "The loop has only one terminating value. Provider-declared failures are stable terminal outcomes, so the worker never reaches its return statement.",
      principle: "Polling is a state machine with success, failure, and time boundaries. Enumerate every terminal state, use a monotonic deadline, surface the provider's failure context, and test that unknown or repeated states cannot occupy a worker forever.",
      correctedCode: "def wait_for_job(job_id, timeout_seconds=300):\n    deadline = time.monotonic() + timeout_seconds\n    while time.monotonic() < deadline:\n        status = provider.status(job_id)\n        if status == \"succeeded\":\n            return status\n        if status in {\"failed\", \"cancelled\"}:\n            raise JobFailed(job_id, status)\n        time.sleep(2)\n    raise TimeoutError(job_id)"
    },
    {
      id: "loops-empty-candidates",
      title: "The scan assumes a first candidate",
      context: "Policy filtering can legitimately leave no eligible deployment region; callers expect a domain error they can turn into a safe deployment stop.",
      code: "def lowest_latency(candidates):\n    best = candidates[0]\n    for candidate in candidates[1:]:\n        if candidate.latency_ms < best.latency_ms:\n            best = candidate\n    return best",
      question: "What pre-loop boundary is missing?",
      hint: "Trace the function before the loop when candidates is empty.",
      answer: "Indexing candidates[0] raises an incidental IndexError on valid empty input. Check emptiness and raise the domain-specific no-region error.",
      distractors: [
        wrong("Initialize best to None and keep the same comparison so the loop can establish a first candidate naturally.", "The first latency comparison against None fails unless another branch is added, merely moving the empty-input reasoning into the loop."),
        wrong("Append a sentinel region with infinite latency so the loop always has an initial item and returns it when no real region exists.", "Returning a fake region can let deployment continue with invalid routing; the contract requires a visible safe stop."),
        wrong("Catch IndexError around candidates[0] and return None so callers can distinguish an empty candidate set without another exception type.", "Returning an optional value silently broadens the API and can trigger a later attribute error instead of the promised actionable domain failure.")
      ],
      correctIndex: 0,
      explanation: "The seed is read before any loop condition can protect it. Empty input therefore leaks a low-level indexing error rather than the deployment-domain outcome.",
      principle: "Reduction loops need an explicit empty-input contract because their initial accumulator often comes from the collection. Reject emptiness with domain context, provide a deliberate default, or use an API whose empty behavior is explicit and tested.",
      correctedCode: "def lowest_latency(candidates):\n    if not candidates:\n        raise NoEligibleRegionError()\n    return min(candidates, key=lambda candidate: candidate.latency_ms)"
    },
    {
      id: "loops-cap-after-action",
      title: "The safety cap is checked too late",
      context: "A recovery command must restore at most 1,000 accounts per approved run; changing a 1,001st account violates the operator's blast-radius limit.",
      code: "def restore(accounts, limit=1000):\n    restored = 0\n    for account in accounts:\n        restore_account(account)\n        restored += 1\n        if restored > limit:\n            break\n    return restored",
      question: "Which ordering defect exceeds the authorized limit?",
      hint: "Trace the side effect and counter when restored already equals limit.",
      answer: "The loop restores limit + 1 accounts before checking the cap. Guard before the side effect or iterate over a bounded view.",
      distractors: [
        wrong("Change the condition to restored >= limit while leaving it after restore_account so the loop stops on the configured count.", "That returns the right count for positive limits, but limit zero still performs one unauthorized restore before the check."),
        wrong("Initialize restored to one so the greater-than comparison accounts for the first restore before the loop begins.", "The reported count becomes wrong and the side-effect ordering remains difficult to prove for zero and other boundaries."),
        wrong("Clamp limit to len(accounts) so the loop never checks a maximum larger than the work available in memory.", "Clamping oversized limits is unrelated; a configured limit smaller than the collection can still be exceeded by one mutation.")
      ],
      correctIndex: 3,
      explanation: "The guard observes state only after the irreversible operation. When the count is already at the limit, another account is changed before termination.",
      principle: "A blast-radius or quota guard must run before the side effect it constrains. Prove behavior at zero, one, and exactly-at-limit inputs, and return enough evidence for operators to reconcile which objects were actually changed.",
      correctedCode: "from itertools import islice\n\ndef restore(accounts, limit=1000):\n    if limit < 0:\n        raise ValueError(\"limit must be non-negative\")\n    restored = 0\n    for account in islice(accounts, limit):\n        restore_account(account)\n        restored += 1\n    return restored"
    },
    {
      id: "loops-negative-remaining",
      title: "Remaining work becomes permanently truthy",
      context: "The job reserves capacity in chunks of one hundred until it covers the requested count, including requests that are not exact chunk multiples.",
      code: "def reserve(requested):\n    remaining = requested\n    while remaining:\n        reserve_capacity(100)\n        remaining -= 100",
      question: "Why can a normal request loop forever?",
      hint: "Trace requested=150 and remember the truth value of a negative integer.",
      answer: "For 150, remaining becomes -50, and negative integers stay truthy forever. Loop while remaining > 0 and reserve only the needed final amount.",
      distractors: [
        wrong("Use abs(remaining) in the while condition so overshooting below zero is treated symmetrically with work still above zero.", "The absolute value of a nonzero negative number remains truthy, so the loop continues moving farther away from termination."),
        wrong("Round requested up to the nearest hundred before the loop so repeated subtraction always reaches exactly zero.", "That may terminate but silently reserves more capacity than requested, which can violate quotas and increase customer cost."),
        wrong("Change the decrement to remaining //= 100 so every iteration reduces the order of magnitude until the value reaches zero.", "Division no longer tracks capacity consumed, and small positive requests become zero after reserving an unrelated fixed amount.")
      ],
      correctIndex: 1,
      explanation: "Python treats every nonzero integer as truthy, including negative values. Fixed subtraction overshoots zero whenever the request is not divisible by one hundred.",
      principle: "Loop conditions should express the directional invariant, not merely nonzero state. When processing quantities in chunks, consume the actual final amount, prove that remaining moves monotonically toward zero, and test partial-tail requests as first-class cases.",
      correctedCode: "def reserve(requested):\n    if requested < 0:\n        raise ValueError(\"requested must be non-negative\")\n    remaining = requested\n    while remaining > 0:\n        amount = min(100, remaining)\n        reserve_capacity(amount)\n        remaining -= amount"
    }
  ]
};
