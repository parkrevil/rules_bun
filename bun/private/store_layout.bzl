"""The npm store layout of a target's packages, shared by `bun_binary`, `bun_test` and `bun_build`.

`store_layout` computes which package instances a target carries, where each lies in a store, and
the links between them (feature 008 research R12); the rules turn that description into actions:
`bun_binary` and `bun_test` into copy and link actions under their copy tree's `.store/`, the
`bun_build` driver into copies and links under each lockfile directory of its private copy.
"""

load(":library.bzl", "packages_of")
load(":providers.bzl", "BunDeclaredTargetsInfo", "BunLibraryInfo")

def name_version(instance):
    """An instance's package name and version, `<name>@<version>`, for messages."""
    return "{}@{}".format(instance.package, instance.store_name[len(instance.package.replace("/", "+")) + 1:])

def store_path(instance):
    """An instance's store directory, as Bun's isolated store names an entry (feature 006 BC-11).

    `<name>@<version>`, with `+<peer hash>` for an entry whose transitive peers bind
    (`fmt_store_path`, Bun's src/install/isolated_install/Store.rs L450-L466 at bun-v1.4.4), so
    a package version reached under different peer bindings is one directory per binding.
    """
    return instance.store_name + ("+" + instance.peer_hash if instance.peer_hash else "")

def store_key(instance, instance_id = None):
    """The identity of `instance`, or of the instance its edge names, across hubs (US9)."""
    return str(instance.label.same_package_label(instance_id or instance.id))

def _resolved(instances, instance, alias):
    """What `alias` of `instance` resolves to: package version and, if ordinary, `bun.lock` key."""
    target = instance.edges.get(alias)
    key = store_key(instance, target) if target != None else None
    text = name_version(instances[key]) if key in instances else (target or "nothing")
    dependency_key = instance.dependency_keys.get(alias)
    return text if dependency_key == None else '{} (bun.lock key "{}")'.format(text, dependency_key)

# The content identity of an instance (feature 005 research R1), in the order differences are
# reported: field, name in the error.
_IDENTITY = [("integrity", "integrity"), ("source", "source"), ("exclude", "exclusion policy")]

def _identity_value(instance, field):
    value = getattr(instance, field)
    return json.encode(value) if type(value) == "list" else value

def _identity_difference(first, second):
    """The first content-identity property two instances differ in, or `None`."""
    for field, what in _IDENTITY:
        if _identity_value(first, field) != _identity_value(second, field):
            return struct(field = field, what = what)
    return None

def _equivalent(instances, first, second):
    """Whether two instances of one package version come from different hubs and lay out alike.

    They lay out alike when their content identity (integrity, source, exclusion policy) is equal
    and every edge reaches the same package version; the uniqueness check holds the instances
    those edges reach to the same rule.
    """
    if first.label.repo_name == second.label.repo_name and first.hub == second.hub:
        return False
    if _identity_difference(first, second):
        return False
    if sorted(first.edges.keys()) != sorted(second.edges.keys()) or sorted(first.peers) != sorted(second.peers):
        return False
    if first.members != second.members:
        return False
    for alias in first.edges.keys():
        a = instances.get(store_key(first, first.edges[alias]))
        b = instances.get(store_key(second, second.edges[alias]))
        if (a == None) != (b == None) or (a != None and store_path(a) != store_path(b)):
            return False
    return True

def _check_unique(ctx, instances):
    """Picks one instance per store directory and fails when two differ (FR-003, FR-017, US5-4).

    Instance IDs are unique within one hub only, so `instances` is keyed by `store_key`. One hub
    gives the store entries of one package version different directories when their peer bindings
    differ (`store_path`, feature 006 BC-11). Instances of different hubs (several lockfiles)
    with one directory and one content identity whose edges reach the same directories lay out
    alike and are carried once; any other two instances with one directory fail. The error names
    the first content-identity property that differs, else the first dependency whose
    resolutions differ in version or `bun.lock` key; when two instances differ only through
    instances below them, those are reported instead.

    Returns:
        Key -> the key of the instance carried in its place.
    """
    groups = {}
    for key in sorted(instances.keys()):
        groups.setdefault(store_path(instances[key]), []).append(key)
    carried = {}
    conflicts = []
    for directory in sorted(groups.keys()):
        classes = []
        for key in groups[directory]:
            match = [c for c in classes if _equivalent(instances, instances[c], instances[key])]
            if not match:
                classes.append(key)
            carried[key] = match[0] if match else key
        if len(classes) > 1:
            conflicts.append((instances[classes[0]], instances[classes[1]]))
    for first, second in conflicts:
        difference = _identity_difference(first, second)
        if difference:
            fail("{}: the npm package {} comes from the hubs {} ({}) and {} ({}) with different {}: {} and {}; one instance per package version and peer bindings is carried only when both hubs describe the same content".format(
                ctx.label,
                name_version(first),
                first.hub,
                first.lockfile,
                second.hub,
                second.lockfile,
                difference.what,
                _identity_value(first, difference.field),
                _identity_value(second, difference.field),
            ))
    for first, second in conflicts:
        for alias in sorted({a: True for a in first.edges.keys() + second.edges.keys()}.keys()):
            if _resolved(instances, first, alias) == _resolved(instances, second, alias):
                continue
            fail('{}: the npm package {} would be carried twice, because its {} "{}" resolves to {} and to {}; a target holds one instance of each package version and peer bindings, so its dependencies must agree on it'.format(
                ctx.label,
                name_version(first),
                "peer" if alias in first.peers or alias in second.peers else "dependency",
                alias,
                _resolved(instances, first, alias),
                _resolved(instances, second, alias),
            ))
    if conflicts:
        first, second = conflicts[0]
        fail("{}: the npm package {} would be carried as the two instances {} and {}; a target holds one instance of each package version and peer bindings".format(
            ctx.label,
            name_version(first),
            store_key(first),
            store_key(second),
        ))
    return carried

def _link_dir(label):
    """The runfiles path of a label's package, where the copy tree holds that package's files."""
    return "/".join([p for p in [label.repo_name or "_main", label.package] if p])

def lockfile_dir(lockfile):
    """The mirror path of the package holding a hub's `bun.lock` (feature 008 research R3).

    Args:
        lockfile: The `bun.lock` label text of an instance (`NpmInstanceInfo.lockfile`).

    Returns:
        The main repository's package path, or another repository's
        `external/<repository>/<package>`.
    """
    label = Label(lockfile)
    if not label.repo_name:
        return label.package
    return "/".join([p for p in ["external", label.repo_name, label.package] if p])

def _display(label):
    """A label as its BUILD files write it: `//pkg:name` in the main repository."""
    return "//{}:{}".format(label.package, label.name) if not label.repo_name else str(label)

def _declared_members(deps, copied):
    """The workspace members a target declares, by label and by `package.json` (feature 006 BC-4).

    A target collected by `declared_targets_aspect` counts only where every source and data file
    of its `BunLibraryInfo` is in the copy tree (T124, T140). Bazel reports a target reached through
    an `alias` under the label of the target the alias names, and no API gives the alias's label,
    so a member whose target is an alias is recognized by its `package.json`, the source file
    `<member package>:package.json`, among the files of such a target (T146).

    Args:
        deps: The targets whose `BunDeclaredTargetsInfo` is searched.
        copied: Dict whose keys are the `File`s copied into the copy tree.

    Returns:
        `struct(labels, manifests)`: the labels of the counted targets, and the labels of the
        `package.json` source files among their files, each as a dict from its string.
    """
    labels = {}
    manifests = {}
    targets = depset(transitive = [d[BunDeclaredTargetsInfo].targets for d in deps if BunDeclaredTargetsInfo in d])
    for target in targets.to_list():
        if str(target.label) in labels:
            continue
        files = target.srcs.to_list() + target.data.to_list()
        if not all([f in copied for f in files]):
            continue
        labels[str(target.label)] = True
        for f in files:
            if f.is_source and f.basename == "package.json":
                manifests[str(f.owner)] = True
    return struct(labels = labels, manifests = manifests)

def _member_edges(ctx, deps, instances, kept, copied):
    """Links each carried instance's dependencies on workspace members (feature 006 BC-4).

    The hub links such a dependency by path only, to the member's package, where the files of the
    member's target are copied; the target must declare the member's target (in its `deps`,
    directly or through other targets, built by any rule, that pass its `BunLibraryInfo` on), else
    analysis fails naming it. A member counts as declared only where every source and data file of
    its `BunLibraryInfo` (its `package.json` among them) is in the copy tree, which holds what the
    program's `BunLibraryInfo` carries; `declared_targets_aspect` finds the member's target and its
    files through any attribute, and the attributes walked decide nothing (T124, T140). A target
    whose files hold the member's `package.json` counts as the member's target too, which is how
    the target an `alias` names counts (`_declared_members`, T146).

    Args:
        ctx: The rule context.
        deps: The targets whose `BunDeclaredTargetsInfo` is searched.
        instances: Instance key (`store_key`) -> `NpmInstanceInfo`.
        kept: The keys of the carried instances.
        copied: Dict whose keys are the `File`s copied into the copy tree.

    Returns:
        The edges `(path, struct(kind = "member", path))`, each path relative to a store root and
        each target the member's package path.
    """
    edges = []
    declared = None
    for key in kept:
        instance = instances[key]
        for alias, member in sorted(instance.members.items()):
            if declared == None:
                declared = _declared_members(deps, copied)
            if str(member) not in declared.labels and str(member.same_package_label("package.json")) not in declared.manifests:
                fail('{}: the npm package {} links its dependency "{}" to the workspace member {}, which this target does not declare; add {} to its deps, or a target that carries {}'.format(
                    ctx.label,
                    name_version(instance),
                    alias,
                    _display(member),
                    _display(member),
                    _display(member.same_package_label("package.json")),
                ))
            path = "{}/node_modules/{}".format(store_path(instance), alias)
            edges.append((path, struct(kind = "member", path = _link_dir(member), lockfile = None)))
    return edges

def store_layout(ctx, deps, copied):
    """Lays out the packages of `deps` as a strict store (research R5; feature 008 R12).

    Each carried instance is one store entry, `<store directory>/node_modules/<package>` relative
    to a store root; each dependency edge is a directory link next to it, and each link record a
    direct link in its workspace package's `node_modules`, to a store entry or, for a workspace
    member, to the member's package, where the member target's files are copied.

    Args:
        ctx: The rule context.
        deps: The target's `deps`.
        copied: Dict whose keys are the `File`s copied into the copy tree.

    Returns:
        `struct(entries, edges, links, checks, paths)`:
        `entries`, the carried instances as `struct(key, path, tree, lockfiles)`, `path`
        relative to a store root and `lockfiles` the sorted `bun.lock` label texts of the hubs
        the entry stands for (`lockfile_dir` gives each one's mirror path);
        `edges`, `(path, target)` pairs, `path` relative to a store root;
        `links`, `(path, target)` pairs, `path` the link's runfiles path in its workspace package;
        each `target` a `struct(kind, path, lockfile)`: kind `"store"` with a store-root
        relative entry path and, for a link, the `bun.lock` label text of the link's own hub, or
        kind `"member"` with the member's package runfiles path;
        `checks`, the replacement stamps of the carried instances;
        `paths`, instance key (`store_key`) -> the path of the entry carried in its place.
    """
    records = depset(transitive = [packages_of(d[BunLibraryInfo]) for d in deps]).to_list()
    if not records:
        return struct(entries = [], edges = [], links = [], checks = [], paths = {})
    instances = {}
    record_roots = []
    for record in records:
        root_key = None
        for instance in record.instances.to_list():
            instances.setdefault(store_key(instance), instance)
            if instance.id == record.root:
                root_key = store_key(instance)
        record_roots.append(root_key)
    carried = _check_unique(ctx, instances)

    kept = sorted([k for k in instances.keys() if carried[k] == k])
    paths = {}
    for key in kept:
        instance = instances[key]
        paths[key] = "{}/node_modules/{}".format(store_path(instance), instance.package)
    lockfiles = {}
    for key in instances.keys():
        paths[key] = paths[carried[key]]
        lockfiles.setdefault(carried[key], {})[instances[key].lockfile] = True
    entries = [
        struct(
            key = key,
            path = paths[key],
            tree = instances[key].tree,
            lockfiles = sorted(lockfiles[key].keys()),
        )
        for key in kept
    ]
    edges = []
    for key in kept:
        instance = instances[key]
        for alias, target in sorted(instance.edges.items()):
            target = store_key(instance, target)
            if alias == instance.package or target not in paths:
                continue
            path = "{}/node_modules/{}".format(store_path(instance), alias)
            edges.append((path, struct(kind = "store", path = paths[target], lockfile = None)))
    edges.extend(_member_edges(ctx, deps, instances, kept, copied))
    links = {}
    for record, root_key in zip(records, record_roots):
        path = "{}/node_modules/{}".format(record.link_dir, record.alias)
        if record.workspace_target != None:
            # A workspace member: the member target's files are copied to its package (R5).
            links.setdefault(path, struct(kind = "member", path = record.workspace_target, lockfile = None))

        # A platform-restricted optional root is absent on other platforms (research R8).
        if root_key in paths:
            links.setdefault(path, struct(
                kind = "store",
                path = paths[root_key],
                lockfile = instances[root_key].lockfile,
            ))
    return struct(
        entries = entries,
        edges = edges,
        links = [(path, links[path]) for path in sorted(links.keys())],
        checks = [instances[k].check for k in kept if instances[k].check],
        paths = paths,
    )
