const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const validateEdgeFormat = (str) => {
    if (typeof str !== "string") return false;
    const s = str.trim();
    if (!/^[A-Z]->[A-Z]$/.test(s)) return false;
    const [a, b] = s.split("->");
    return a !== b;
};

const constructGraph = (edges) => {
    const adjacencyMap = {};
    const parentTracker = {};
    const nodes = new Set();

    edges.forEach((item) => {
        const [p, c] = item.split("->");

        if (parentTracker[c] !== undefined) return;

        parentTracker[c] = p;

        if (!adjacencyMap[p]) adjacencyMap[p] = [];
        adjacencyMap[p].push(c);

        nodes.add(p);
        nodes.add(c);
    });

    return { adjacencyMap, parentTracker, nodes };
};

const explore = (node, graph, pathSet) => {
    if (pathSet.has(node)) return { cycle: true };

    const newPath = new Set(pathSet);
    newPath.add(node);

    let result = {};

    if (graph[node]) {
        for (let nxt of graph[node]) {
            const out = explore(nxt, graph, newPath);
            if (out.cycle) return { cycle: true };
            result[nxt] = out.data;
        }
    }

    return { data: result };
};

const calculateMaxDepth = (obj) => {
    if (!obj || Object.keys(obj).length === 0) return 0;

    let depthVals = Object.values(obj).map((child) =>
        calculateMaxDepth(child)
    );

    return 1 + Math.max(...depthVals);
};

app.post("/bfhl", (req, res) => {
    const inputArr = Array.isArray(req.body.data) ? req.body.data : [];

    const badInputs = [];
    const repeated = [];
    const seenEdges = new Set();
    const cleanEdges = [];

    inputArr.forEach((raw) => {
        const val = typeof raw === "string" ? raw.trim() : "";

        if (!validateEdgeFormat(val)) {
            badInputs.push(raw);
            return;
        }

        if (seenEdges.has(val)) {
            if (!repeated.includes(val)) repeated.push(val);
            return;
        }

        seenEdges.add(val);
        cleanEdges.push(val);
    });

    const { adjacencyMap, parentTracker, nodes } =
        constructGraph(cleanEdges);

    const childrenSet = new Set(Object.keys(parentTracker));

    let rootNodes = [...nodes].filter((n) => !childrenSet.has(n));

    if (rootNodes.length === 0 && nodes.size > 0) {
        rootNodes = [Array.from(nodes).sort()[0]];
    }

    const output = [];
    const visitedAll = new Set();

    let treeCount = 0;
    let cycleCount = 0;
    let bestRoot = "";
    let bestDepth = 0;

    const markVisited = (n) => {
        visitedAll.add(n);
        if (adjacencyMap[n]) {
            adjacencyMap[n].forEach(markVisited);
        }
    };

    rootNodes.forEach((root) => {
        if (visitedAll.has(root)) return;

        const resTree = explore(root, adjacencyMap, new Set());

        if (resTree.cycle) {
            output.push({
                root,
                tree: {},
                has_cycle: true,
            });
            cycleCount++;
            return;
        }

        const treeObj = { [root]: resTree.data };
        const depthVal = calculateMaxDepth(resTree.data) + 1;

        output.push({
            root,
            tree: treeObj,
            depth: depthVal,
        });

        treeCount++;

        if (
            depthVal > bestDepth ||
            (depthVal === bestDepth && root < bestRoot)
        ) {
            bestDepth = depthVal;
            bestRoot = root;
        }

        markVisited(root);
    });

    res.json({
        user_id: "yourname_ddmmyyyy",
        email_id: "your@email.com",
        college_roll_number: "yourrollnumber",
        hierarchies: output,
        invalid_entries: badInputs,
        duplicate_edges: repeated,
        summary: {
            total_trees: treeCount,
            total_cycles: cycleCount,
            largest_tree_root: treeCount ? bestRoot : "",
        },
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Running on ${PORT}`));