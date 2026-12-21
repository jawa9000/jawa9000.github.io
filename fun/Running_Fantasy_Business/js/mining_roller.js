/*
    mining_roller.js - d100 roll engine for MINING_TABLES (see mining_tables.js).

    Yields are flattened into cumulative [min, max) ranges over 0-100, and rolled
    with a continuous Math.random() * 100, so 0.5% entries get exactly half a band.

    API (global MiningRoller):
      listMines()              -> array of mines
      getMine(mineId)          -> mine or null
      getEntries(mineId)       -> [{ category, material, pct }] in roll order
      rollMine(mineId, count=1)-> array of { roll, d100, category, material, pct }
      createRoller(mineId)     -> fast () => result, for big simulations
      getMineTotals(mineId)    -> { host, target, other, total, entries }
      validateMine(mine)       -> { id, errors: [], warnings: [] }
      validateAll()            -> { ok, results }  (also logs problems to the console)
      slugify(text)            -> "blue-spinel"

    Categories: "host" (host stone), "target" (target ore), "other" (secondary yield).
    For a self-host mine (isSelfHost), the host-stone entry that IS the target
    material is reported as "target", so a Granite mine shows granite as its target.
*/
(function (global) {
    const TOLERANCE = 0.01;
    const rangeCache = {};

    function slugify(text) {
        return String(text).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }

    function sameMaterial(a, b) {
        return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
    }

    function listMines() {
        // MINING_TABLES is a top-level const (a script global, not a window property).
        const tables = typeof MINING_TABLES !== 'undefined' ? MINING_TABLES : global.MINING_TABLES;
        return (tables && tables.mines) || [];
    }

    function getMine(mineId) {
        return listMines().find(m => m.id === mineId) || null;
    }

    function entriesForMine(mine) {
        const entries = [];
        (mine.hostStoneYields || []).forEach(y => {
            const isTarget = mine.isSelfHost && sameMaterial(y.material, mine.targetMaterial);
            entries.push({ category: isTarget ? 'target' : 'host', material: y.material, pct: y.pct });
        });
        if (mine.targetYieldPct > 0) {
            entries.push({ category: 'target', material: mine.targetMaterial, pct: mine.targetYieldPct });
        }
        (mine.otherYields || []).forEach(y => {
            entries.push({ category: 'other', material: y.material, pct: y.pct });
        });
        return entries;
    }

    function getEntries(mineId) {
        const mine = getMine(mineId);
        return mine ? entriesForMine(mine) : [];
    }

    function getRanges(mineId) {
        if (rangeCache[mineId]) return rangeCache[mineId];
        const mine = getMine(mineId);
        if (!mine) throw new Error(`Unknown mine: ${mineId}`);
        let min = 0;
        const ranges = entriesForMine(mine)
            .filter(e => e.pct > 0)
            .map(e => {
                const range = Object.assign({}, e, { min, max: min + e.pct });
                min = range.max;
                return range;
            });
        rangeCache[mineId] = ranges;
        return ranges;
    }

    function rollFromRanges(ranges) {
        // Roll against the table's real total so a slightly-off table still
        // always returns a result (validateAll() reports the mismatch).
        const total = ranges.length ? ranges[ranges.length - 1].max : 0;
        const roll = Math.random() * total;
        let hit = ranges[ranges.length - 1];
        for (let i = 0; i < ranges.length; i++) {
            if (roll < ranges[i].max) { hit = ranges[i]; break; }
        }
        return {
            roll,
            d100: Math.min(100, Math.floor(roll) + 1), // clean 1-100 readout for logs
            category: hit.category,
            material: hit.material,
            pct: hit.pct
        };
    }

    function createRoller(mineId) {
        const ranges = getRanges(mineId);
        return () => rollFromRanges(ranges);
    }

    function rollMine(mineId, count = 1) {
        const roll = createRoller(mineId);
        const results = [];
        for (let i = 0; i < Math.max(1, count); i++) results.push(roll());
        return results;
    }

    function round2(n) {
        return Math.round(n * 100) / 100;
    }

    function getMineTotals(mineId) {
        const totals = { host: 0, target: 0, other: 0, total: 0, entries: getEntries(mineId) };
        totals.entries.forEach(e => {
            totals[e.category] += e.pct;
            totals.total += e.pct;
        });
        ['host', 'target', 'other', 'total'].forEach(k => { totals[k] = round2(totals[k]); });
        return totals;
    }

    function validateMine(mine) {
        const errors = [];
        const warnings = [];
        const all = [].concat(mine.hostStoneYields || [], mine.otherYields || []);

        all.forEach(y => {
            if (typeof y.pct !== 'number' || y.pct < 0) errors.push(`${y.material} has an invalid pct (${y.pct}).`);
        });
        if (typeof mine.targetYieldPct !== 'number' || mine.targetYieldPct < 0) {
            errors.push(`targetYieldPct is invalid (${mine.targetYieldPct}).`);
        }

        const sum = all.reduce((s, y) => s + (y.pct || 0), 0) + (mine.targetYieldPct || 0);
        if (Math.abs(sum - 100) > TOLERANCE) errors.push(`Yields sum to ${round2(sum)}%, not 100%.`);

        // Double-counting: each material may appear once per mine.
        const seen = {};
        all.forEach(y => {
            const key = String(y.material).trim().toLowerCase();
            if (seen[key]) errors.push(`${y.material} is listed more than once.`);
            seen[key] = true;
        });
        const targetKey = String(mine.targetMaterial).trim().toLowerCase();
        if (mine.isSelfHost) {
            if (mine.targetYieldPct > 0) errors.push('Self-host mine has targetYieldPct > 0 (target would be double-counted).');
            if (!(mine.hostStoneYields || []).some(y => sameMaterial(y.material, mine.targetMaterial))) {
                errors.push(`Self-host mine does not list ${mine.targetMaterial} in hostStoneYields.`);
            }
        } else {
            if (seen[targetKey] && mine.targetYieldPct > 0) {
                errors.push(`${mine.targetMaterial} appears as both target and host/other yield (double-counted).`);
            }
            if (!(mine.targetYieldPct > 0)) warnings.push('Not a self-host mine, but targetYieldPct is 0.');
        }
        return { id: mine.id, errors, warnings };
    }

    function validateAll() {
        const results = listMines().map(validateMine);
        const ids = {};
        listMines().forEach(m => {
            if (ids[m.id]) results.push({ id: m.id, errors: [`Duplicate mine id "${m.id}".`], warnings: [] });
            ids[m.id] = true;
        });
        results.forEach(r => {
            r.errors.forEach(e => console.warn(`[mining_tables] ${r.id}: ${e}`));
            r.warnings.forEach(w => console.info(`[mining_tables] ${r.id}: ${w}`));
        });
        return { ok: results.every(r => r.errors.length === 0), results };
    }

    global.MiningRoller = {
        listMines, getMine, getEntries, rollMine, createRoller,
        getMineTotals, validateMine, validateAll, slugify
    };

    // Dev check: validate every table as soon as the page loads.
    validateAll();
})(window);
