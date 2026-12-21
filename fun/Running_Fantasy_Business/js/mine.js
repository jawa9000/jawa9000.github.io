/*
    https://angrygolem-games.com/dwarves-mining-4-dd-mining-guide-mining-output/
*/

// mine.js - rewritten for clarity and robust UI/logic
$(function () {
    // --- State ---
    let minedOutputTotal = {};
    let grandTotal = 0;
    let miningLocks = {}; // {coal: true, gold: true, ...} true=can mine
    let disabledItems = new Set(); // items removed via checkbox

    // --- Mine tables (mining_tables.js / mining_roller.js) ---
    const CATEGORY_LABELS = { host: 'Host stone', target: 'Target ore', other: 'Secondary yield' };
    // Mine Quality scales the gp value of every mined unit.
    const QUALITY_MULTIPLIERS = { dead: 0, poor: 0.5, moderate: 1, excellent: 1.5 };
    const materialIdCache = {};

    // "All Mines" -> null; otherwise the selected mine id.
    function getActiveMineId() {
        const id = $('#mineSelect').val();
        return id && id !== 'all' && MiningRoller.getMine(id) ? id : null;
    }

    // Map a table material name to its key in minedOutput (mine_data.js):
    // "Blue Spinel" -> blueSpinel, "Lapis Lazuli" -> "lapis lazuli", "Tin" -> tin.
    function materialIdFor(name) {
        if (materialIdCache[name]) return materialIdCache[name];
        const words = String(name).trim().toLowerCase().split(/\s+/);
        const camel = words[0] + words.slice(1).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
        const spaced = words.join(' ');
        let id = camel;
        if (minedOutput[camel]) id = camel;
        else if (minedOutput[spaced]) id = spaced;
        else console.warn(`[mines] No gp values in minedOutput for "${name}" (expected key "${camel}").`);
        materialIdCache[name] = id;
        return id;
    }

    // Every material that can be produced right now: { id: { id, name, gpOutput, category } }.
    function getCatalog() {
        const catalog = {};
        const mineId = getActiveMineId();
        if (!mineId) {
            [stones, metals, exotics, gemstones].forEach(group => {
                Object.keys(group).forEach(key => {
                    catalog[key] = { id: key, name: group[key].name, gpOutput: group[key].gpOutput, category: null };
                });
            });
            return catalog;
        }
        MiningRoller.getEntries(mineId).forEach(entry => {
            const id = materialIdFor(entry.material);
            catalog[id] = {
                id,
                name: entry.material,
                gpOutput: (minedOutput[id] && minedOutput[id].gpOutput) || [0],
                category: entry.category
            };
        });
        return catalog;
    }

    // Helper text for the lock icon, which depends on its current state.
    function lockTitle(isLocked) {
        return isLocked
            ? 'Locked: this material is mined and counted; click to unlock and exclude it.'
            : 'Unlocked: this material is skipped and not counted; click to lock and include it.';
    }

    // One output row. `res` = { id, name, tally, count, category }.
    function renderRow(res, checked) {
        const isLocked = !!miningLocks[res.id];
        const icon = isLocked ? '🔒' : '🔓';
        const pill = res.category
            ? `<span class="yield-pill yield-${res.category}">${CATEGORY_LABELS[res.category]}</span>`
            : '';
        return `<p class="indented">
                    <input type="checkbox" class="mined" id="${res.id}" ${checked ? 'checked' : ''} title="Checked materials are mined; uncheck to remove ${res.name} from the list.">
                    <span class="mining-lock-icon" data-lock-id="${res.id}" data-locked="${isLocked ? 'true' : 'false'}" title="${lockTitle(isLocked)}" aria-label="${lockTitle(isLocked)}" style="cursor:pointer;user-select:none;font-size:1.2em;margin-left:7px;vertical-align:middle;">${icon}</span>
                    ${res.name}: <span>${numberWithCommas(Math.round(res.tally || 0))} gp (${numberWithCommas(res.count || 0)} units)</span>${pill}
                </p>`;
    }

    function renderMineCard() {
        const mineId = getActiveMineId();
        if (!mineId) {
            $('#mineCard').html(
                `<h3>All Mines</h3>` +
                `<p class="mine-biome">Every stone, metal, exotic and gemstone table, rolled by category.</p>`
            );
            return;
        }
        const mine = MiningRoller.getMine(mineId);
        const totals = MiningRoller.getMineTotals(mineId);
        const check = MiningRoller.validateMine(mine);
        const missing = totals.entries
            .map(e => e.material)
            .filter(name => !minedOutput[materialIdFor(name)]);
        let html =
            `<h3>${mine.targetMaterial} Mine</h3>` +
            `<p class="mine-biome">${mine.biome}</p>` +
            `<p><span class="yield-pill yield-target">${CATEGORY_LABELS.target} ${totals.target}%</span>` +
            `<span class="yield-pill yield-host">${CATEGORY_LABELS.host} ${totals.host}%</span>` +
            `<span class="yield-pill yield-other">${CATEGORY_LABELS.other} ${totals.other}%</span></p>`;
        if (check.errors.length) html += `<p class="mine-warning">⚠ ${check.errors.join(' ')}</p>`;
        if (missing.length) html += `<p class="mine-warning">⚠ No gp values for: ${missing.join(', ')} (worth 0 gp).</p>`;
        $('#mineCard').html(html);
    }

    function initMineControls() {
        MiningRoller.listMines().forEach(mine => {
            $('#mineSelect').append($('<option>').val(mine.id).text(mine.targetMaterial));
        });
        renderMineCard();
    }

    $('#mineSelect').on('change', function () {
        renderMineCard();
    });

    // --- Event Handlers ---
    $('#mine').on('click', function () {
        generateResources();
    });

    $('#toggle').on('click', function () {
        const enable = $(this).val() === 'Enable';
        $('#output input[type="checkbox"].mined').prop('checked', enable);
        // When enabling all, clear disabledItems; when disabling all, add all.
        $('#output input[type="checkbox"].mined').each(function () {
            const id = $(this).attr('id');
            if (enable) {
                disabledItems.delete(id);
            } else {
                disabledItems.add(id);
            }
        });
        $(this).val(enable ? 'Disable' : 'Enable').text(enable ? 'Disable' : 'Enable');
        updateSummary();
    });

    $('#showHide').on('click', function () {
        // Treat initial "Show/Hide" value as "Show"
        const isShowAction = $(this).val() === 'Show' || $(this).val() === 'Show/Hide';

        if (isShowAction) {
            // Rebuild the output list to include all materials, even ones that
            // were previously removed/hidden. Disabled items will appear with
            // unchecked checkboxes and zero output unless they've generated.
            const catalog = getCatalog();
            initDefaultLocks();
            let outputHtml = '';
            Object.values(catalog).forEach(item => {
                const stats = minedOutputTotal[item.id] || { id: item.id, name: item.name, tally: 0, count: 0 };
                outputHtml += renderRow(Object.assign({}, stats, { category: item.category }), !disabledItems.has(item.id));
            });

            $('#output').html(outputHtml);
            $('#toggle, #showHide').prop('disabled', false);
            $(this).val('Hide').text('Hide');
        } else {
            // Hide disabled/unchecked materials from view, keep enabled items visible.
            $('#output input[type="checkbox"].mined').each(function () {
                const id = $(this).attr('id');
                const isDisabled = disabledItems.has(id) || !$(this).is(':checked');
                $(this).closest('p').toggle(!isDisabled);
            });
            $(this).val('Show').text('Show');
        }

        updateSummary();
    });

    $('#output').on('change', 'input[type="checkbox"].mined', function () {
        const id = $(this).attr('id');
        // If the user unchecks this box, remove the item from the list
        // and mark it as disabled so it is no longer generated.
        if (!$(this).is(':checked')) {
            disabledItems.add(id);
            $(this).closest('p').remove();
        } else {
            // Re-enabling via checkbox clears the disabled state so
            // the item can be generated again.
            disabledItems.delete(id);
        }
        updateSummary();
    });

    // Auto-update on input changes
    $("#percentage_dragonTip, #percentage_minerTip, #percentage_mineUpkeep, #percentage_miscExpenses, #percentage_mineExpansion, #days, #minerCount, #mineQuality, #mineOwnerCount, #mineSelect").on('input change', function() {
        generateResources();
    });

    // Load locks from icons in DOM or default (nothing selected on first load, use existing state)
    function initLocksFromDOMorDefault() {
        $("#output .mining-lock-icon").each(function() {
            const id = $(this).data('lock-id');
            // data-locked="true" means the icon is in a LOCKED state,
            // which we interpret as "this item is allowed to be mined".
            miningLocks[id] = $(this).attr('data-locked') === 'true';
        });
    }

    // Ensure every material that can currently be produced has an explicit lock
    // state. New items start "locked" (allowed to be mined) until the user
    // unlocks them; existing (e.g. loaded) states are never overwritten.
    function initDefaultLocks() {
        Object.keys(getCatalog()).forEach(key => {
            if (!miningLocks.hasOwnProperty(key)) {
                miningLocks[key] = true;
            }
        });
    }

    // --- Core Functions ---
    function generateResources() {
        // Get input values
        const days = Math.max(1, Math.min(365, parseInt($('#days').val()) || 1));
        const minerCount = Math.max(1, Math.min(1000, parseInt($('#minerCount').val()) || 1));
        const mineQuality = $('#mineQuality').val();
        const qualityMultiplier = QUALITY_MULTIPLIERS.hasOwnProperty(mineQuality) ? QUALITY_MULTIPLIERS[mineQuality] : 1;
        const mineOwnerCount = Math.max(1, parseInt($('#mineOwnerCount').val()) || 1);
        // Percentages
        const dragonPct = parseInt($('#percentage_dragonTip').val()) || 0;
        const minerPct = parseInt($('#percentage_minerTip').val()) || 0;
        const upkeepPct = parseInt($('#percentage_mineUpkeep').val()) || 0;
        const miscPct = parseInt($('#percentage_miscExpenses').val()) || 0;
        const expansionPct = parseInt($('#percentage_mineExpansion').val()) || 0;
        const partyPct = 100 - (dragonPct + minerPct + upkeepPct + miscPct + expansionPct);

        // Reset tallies
        minedOutputTotal = {};
        grandTotal = 0;
        // Prepare all possible materials (for the selected mine) for tallying
        const catalog = getCatalog();
        Object.values(catalog).forEach(item => {
            minedOutputTotal[item.id] = { id: item.id, name: item.name, category: item.category, count: 0, tally: 0 };
        });

        // Make sure we have default lock states, then sync from UI
        initDefaultLocks();
        // Always re-initialize locks based on UI before running
        initLocksFromDOMorDefault();

        // Add one mined unit of `key`, unless the user removed or unlocked it.
        function tallyMaterial(key, gpOutput) {
            if (disabledItems.has(key) || !miningLocks[key] || !minedOutputTotal[key]) {
                return;
            }
            const output = gpOutput[Math.floor(Math.random() * gpOutput.length)] * qualityMultiplier;
            minedOutputTotal[key].tally += output;
            minedOutputTotal[key].count++;
            grandTotal += output;
        }

        const mineId = getActiveMineId();
        if (mineId) {
            // Selected mine: one d100 roll per miner per day on that mine's table.
            const roll = MiningRoller.createRoller(mineId);
            for (let i = 0; i < days * minerCount; i++) {
                const key = materialIdFor(roll().material);
                tallyMaterial(key, catalog[key].gpOutput);
            }
        }

        // All Mines: pick a category, then a material within it.
        for (let d = 0; !mineId && d < days; d++) {
            for (let m = 0; m < minerCount; m++) {
                // 1. Pick mining product category
                const catRoll = Math.floor(Math.random() * 100);
                let category = null;
                for (const k in miningProducts) {
                    const prod = miningProducts[k];
                    if (catRoll >= prod.first && catRoll <= prod.second) {
                        category = prod.name;
                        break;
                    }
                }
                // 2. Pick material within category
                let group = null;
                if (category === 'stones') group = stones;
                else if (category === 'metals') group = metals;
                else if (category === 'exotics') group = exotics;
                else if (category === 'gemstones') group = gemstones;
                if (group) {
                    const matRoll = Math.floor(Math.random() * 100);
                    for (const key in group) {
                        const mat = group[key];
                        if (matRoll >= mat.first && matRoll <= mat.second) {
                            // 3. Pick output from gpOutput (skips removed/unlocked items)
                            tallyMaterial(key, mat.gpOutput);
                            break;
                        }
                    }
                }
            }
        }

        // Mining events (excluding sabotage)
        const miningEvents = [
            {
                name: 'Cave-In',
                effect: function(context) {
                    // Lose 30% of total output
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = Math.round(res.tally * 0.7);
                        res.count = Math.round(res.count * 0.7);
                    });
                    context.grandTotal = Math.round(context.grandTotal * 0.7);
                    return 'Cave-In! Mining is interrupted and 30% of the output is lost.';
                }
            },
            {
                name: 'Rich Vein Discovered',
                effect: function(context) {
                    // Double output for one random material
                    const keys = Object.keys(context.minedOutputTotal).filter(k => context.minedOutputTotal[k].count > 0);
                    if (keys.length > 0) {
                        const key = keys[Math.floor(Math.random() * keys.length)];
                        context.minedOutputTotal[key].tally *= 2;
                        context.minedOutputTotal[key].count *= 2;
                        context.grandTotal *= 1.2; // Slight boost to total
                        return `Rich Vein Discovered! Output for ${context.minedOutputTotal[key].name} is doubled.`;
                    }
                    return '';
                }
            },
            {
                name: 'Monster Attack',
                effect: function(context) {
                    // Lose 20% of miners for this run
                    context.minerCount = Math.max(1, Math.round(context.minerCount * 0.8));
                    return 'Monster Attack! Some miners are lost, reducing output.';
                }
            },
            {
                name: 'Equipment Failure',
                effect: function(context) {
                    // Reduce total output by 20%
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = Math.round(res.tally * 0.8);
                        res.count = Math.round(res.count * 0.8);
                    });
                    context.grandTotal = Math.round(context.grandTotal * 0.8);
                    return 'Equipment Failure! Output is reduced by 20%.';
                }
            },
            {
                name: 'Ancient Artifact Found',
                effect: function(context) {
                    // Add a valuable artifact
                    context.artifact = true;
                    context.grandTotal += 1000;
                    return 'Ancient Artifact Found! A rare item worth 1,000gp is added to the output.';
                }
            },
            {
                name: 'Flooded Shaft',
                effect: function(context) {
                    // Output is zero
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = 0;
                        res.count = 0;
                    });
                    context.grandTotal = 0;
                    return 'Flooded Shaft! Mining is halted and no output is generated.';
                }
            },
            {
                name: 'Miner Strike',
                effect: function(context) {
                    // Reduce miner cut by 5%, increase output by 10%
                    context.minerPct = Math.max(0, context.minerPct - 5);
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = Math.round(res.tally * 1.1);
                    });
                    context.grandTotal = Math.round(context.grandTotal * 1.1);
                    return 'Miner Strike! Miners demand higher pay, but output increases by 10%.';
                }
            },
            {
                name: 'Lucky Day',
                effect: function(context) {
                    // All outputs +10%
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = Math.round(res.tally * 1.1);
                    });
                    context.grandTotal = Math.round(context.grandTotal * 1.1);
                    return 'Lucky Day! All outputs are increased by 10%.';
                }
            },
            {
                name: 'Toxic Gas Leak',
                effect: function(context) {
                    // Reduce output by 15%
                    Object.values(context.minedOutputTotal).forEach(res => {
                        res.tally = Math.round(res.tally * 0.85);
                        res.count = Math.round(res.count * 0.85);
                    });
                    context.grandTotal = Math.round(context.grandTotal * 0.85);
                    return 'Toxic Gas Leak! Some miners are incapacitated, reducing output by 15%.';
                }
            },
            {
                name: 'Dragon Visit',
                effect: function(context) {
                    // Dragon takes an extra 10%
                    context.dragonPct = (context.dragonPct || 0) + 10;
                    return 'Dragon Visit! The dragon takes an extra 10% cut this run.';
                }
            },
            {
                name: 'Gem Rush',
                effect: function(context) {
                    // Double all gemstones
                    Object.keys(context.minedOutputTotal).forEach(key => {
                        if (/gem|spinel|diamond|ruby|sapphire|emerald|opal|topaz|garnet|aquamarine|jade|turquoise|amethyst|quartz|agate|bloodstone|citrine|jasper|moonstone|onyx|tourmaline|zircon|fluorite|obsidian|peridot|jacinth|alexandrite|malachite|azurite|carnelian|chrysopidate|lapis/i.test(key)) {
                            context.minedOutputTotal[key].tally *= 2;
                            context.minedOutputTotal[key].count *= 2;
                        }
                    });
                    context.grandTotal = Math.round(context.grandTotal * 1.2);
                    return 'Gem Rush! All gemstones found are doubled.';
                }
            },
            {
                name: 'New Tunnel Opened',
                effect: function(context) {
                    // Add a bonus material (e.g., platinum)
                    if (context.minedOutputTotal['platinum']) {
                        context.minedOutputTotal['platinum'].tally += 100;
                        context.minedOutputTotal['platinum'].count += 1;
                        context.grandTotal += 100;
                        return 'New Tunnel Opened! Extra platinum is found.';
                    }
                    return '';
                }
            },
            {
                name: 'Legendary Discovery',
                effect: function(context) {
                    context.grandTotal += 5000;
                    return 'Legendary Discovery! A legendary gem or ore worth 5,000gp is found!';
                }
            }
        ];

        // Mining event logic
        let eventMsg = '';
        const daysForEvent = days; // days is already defined in this scope
        // Define which events are positive/helpful
        const positiveEvents = [
            'Rich Vein Discovered',
            'Ancient Artifact Found',
            'Lucky Day',
            'Gem Rush',
            'New Tunnel Opened',
            'Legendary Discovery'
        ];
        let eligibleEvents = miningEvents;
        if (daysForEvent < 7) {
            // Exclude positive events if days < 7
            eligibleEvents = miningEvents.filter(e => !positiveEvents.includes(e.name));
        }
        if (Math.random() < 0.1 && eligibleEvents.length > 0) { // 10% chance
            const event = eligibleEvents[Math.floor(Math.random() * eligibleEvents.length)];
            // Prepare context for event
            const context = {
                minedOutputTotal,
                grandTotal,
                minerCount,
                minerPct,
                dragonPct
            };
            eventMsg = event.effect(context);
            // Sync back any changed values
            grandTotal = context.grandTotal;
            if (context.minerPct !== undefined) $('#percentage_minerTip').val(context.minerPct);
            if (context.dragonPct !== undefined) $('#percentage_dragonTip').val(context.dragonPct);
        }
        // Render output for ALL items in minedOutputTotal
        let outputHtml = '';
        Object.values(minedOutputTotal)
            .sort((a, b) => b.tally - a.tally)
            .forEach(res => {
                outputHtml += renderRow(res, !disabledItems.has(res.id));
            });
        $('#output').html(outputHtml);
        $('#toggle, #showHide').prop('disabled', false);
        updateSummary();
        // Show event message if any
        if (eventMsg) {
            $('.event-message').remove(); // Remove any previous event message
            $('#summary').prepend(`<div class="event-message" style="color:#b52b27;font-weight:bold;">${eventMsg}</div>`);
        } else {
            $('.event-message').remove(); // Remove previous event message if no event this run
        }
    }

    // Remove old .lock-mining event, add lock icon click handler
    $('#output').off('change', "input[type='checkbox'].lock-mining");
    $('#output').on('click', '.mining-lock-icon', function() {
        const id = $(this).data('lock-id');
        const wasLocked = $(this).attr('data-locked') === 'true';
        miningLocks[id] = !wasLocked;
        // Update icon and DOM attribute immediately
        const isLocked = !!miningLocks[id];
        $(this).attr('data-locked', isLocked ? 'true' : 'false');
        $(this).text(isLocked ? '🔒' : '🔓');
        $(this).attr({ title: lockTitle(isLocked), 'aria-label': lockTitle(isLocked) });
    });

    function updateSummary() {
        let total = 0;
        Object.keys(minedOutputTotal).forEach(id => {
            // Only include items that are still present in the list,
            // whose checkbox is checked, and which are locked (allowed to be mined).
            if (!disabledItems.has(id) && $(`#${id}`).is(':checked') && miningLocks[id]) {
                total += minedOutputTotal[id].tally;
            }
        });
        const days = parseInt($('#days').val()) || 1;
        const dragonPct = parseInt($('#percentage_dragonTip').val()) || 0;
        const minerPct = parseInt($('#percentage_minerTip').val()) || 0;
        const upkeepPct = parseInt($('#percentage_mineUpkeep').val()) || 0;
        const miscPct = parseInt($('#percentage_miscExpenses').val()) || 0;
        const expansionPct = parseInt($('#percentage_mineExpansion').val()) || 0;
        const mineOwnerCount = Math.max(1, parseInt($('#mineOwnerCount').val()) || 1);
        const partyPct = 100 - (dragonPct + minerPct + upkeepPct + miscPct + expansionPct);
        const mineName = $('#mineName').val() ? `<strong>${$('#mineName').val()}</strong>: ` : '';
        $('#summary').html(
            `<br/><p>${mineName}<strong>The mine generated <span id="grandTotal">${numberWithCommas(total)}</span>gp worth of materials from ${numberWithCommas(days)} days of labor from the miners</strong>.</p>` +
            `<p>The overlord gets <span id="dragonTipInput">${numberWithCommas(Math.round(total * (dragonPct / 100)))}</span>gp.</p>` +
            `<p>The miners get <span id="minersBonus">${numberWithCommas(Math.round(total * (minerPct / 100)))}</span>gp.</p>` +
            `<p>${numberWithCommas(Math.round(total * (upkeepPct + miscPct) / 100))}gp goes to mine upkeep and misc expenses.</p>` +
            `<p>${numberWithCommas(Math.round(total * (expansionPct) / 100))}gp for mine expansion and facility upgrades.</p>` +
            `<p>And the mine owner${mineOwnerCount > 1 ? 's get' : ' gets'} ${numberWithCommas(Math.round(total * (partyPct / 100) / mineOwnerCount))}gp${mineOwnerCount > 1 ? ' each' : ''}.</p>`
        );
    }

    // Save all data to JSON file
    function saveToJSON() {
        const mineName = $('#mineName').val().trim();
        if (!mineName) {
            alert('Please enter a mine name before saving.');
            return;
        }
        
        const data = {};
        // Save all input and select values
        $('input, select').each(function() {
            const id = $(this).attr('id');
            if (id && id !== 'jsonFileInput') {
                if ($(this).attr('type') === 'checkbox') {
                    data[id] = $(this).is(':checked');
                } else {
                    data[id] = $(this).val();
                }
            }
        });
        
        // Save output checkbox states
        data.outputCheckboxStates = {};
        $('#output input[type="checkbox"]').each(function() {
            const id = $(this).attr('id');
            data.outputCheckboxStates[id] = $(this).is(':checked');
        });
        
        // Save mined output data if available
        if (Object.keys(minedOutputTotal).length > 0) {
            data.minedOutputTotal = {};
            Object.keys(minedOutputTotal).forEach(key => {
                data.minedOutputTotal[key] = minedOutputTotal[key];
            });
            data.grandTotal = grandTotal;
        }
        
        // Save miningLocks
        data.miningLocks = miningLocks;
        
        // Create JSON blob and download
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'fantasy_mine_' + mineName + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Load data from JSON file
    function loadFromJSON(file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                // Load all input and select values
                Object.keys(data).forEach(id => {
                    if (id !== 'outputCheckboxStates' && id !== 'minedOutputTotal' && id !== 'grandTotal' && id !== 'miningLocks') {
                        const $element = $('#' + id);
                        if ($element.length) {
                            if ($element.attr('type') === 'checkbox') {
                                $element.prop('checked', data[id]);
                            } else {
                                $element.val(data[id]);
                            }
                        }
                    }
                });
                
                // Older saves have no mine field: fall back to All Mines.
                if (!data.mineSelect || !MiningRoller.getMine(data.mineSelect)) {
                    $('#mineSelect').val('all');
                }
                renderMineCard();

                // Load miningLocks if any
                if (data.miningLocks) {
                    miningLocks = data.miningLocks;
                } else {
                    miningLocks = {}; // fallback
                }

                // Rebuild disabledItems based on any saved output checkbox states
                disabledItems = new Set();
                if (data.outputCheckboxStates) {
                    Object.keys(data.outputCheckboxStates).forEach(id => {
                        if (data.outputCheckboxStates[id] === false) {
                            disabledItems.add(id);
                        }
                    });
                }
                
                // Regenerate resources if we have the data
                if (data.minedOutputTotal && data.grandTotal !== undefined) {
                    minedOutputTotal = data.minedOutputTotal;
                    grandTotal = data.grandTotal;
                    
                    // Re-render output checkboxes
                    let outputHtml = '';
                    Object.values(minedOutputTotal)
                        .sort((a, b) => b.tally - a.tally)
                        .forEach(res => {
                            const checked = data.outputCheckboxStates && data.outputCheckboxStates[res.id] !== undefined
                                ? data.outputCheckboxStates[res.id]
                                : true;
                            outputHtml += renderRow(res, checked);
                        });
                    $('#output').html(outputHtml);
                    $('#toggle, #showHide').prop('disabled', false);
                } else {
                    // If no output data, just regenerate
                    generateResources();
                    // Restore checkbox states after generation
                    if (data.outputCheckboxStates) {
                        Object.keys(data.outputCheckboxStates).forEach(id => {
                            const $checkbox = $('#' + id);
                            if ($checkbox.length) {
                                $checkbox.prop('checked', data.outputCheckboxStates[id]);
                            }
                        });
                    }
                }
                
                updateSummary();
            } catch (error) {
                alert('Error loading JSON file: ' + error.message);
            }
        };
        reader.readAsText(file);
    }

    // Save JSON button handler
    $('#saveJSON').on('click', function() {
        saveToJSON();
    });

    // Load JSON button handler
    $('#loadJSON').on('click', function() {
        $('#jsonFileInput').click();
    });

    // File input change handler
    $('#jsonFileInput').on('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            loadFromJSON(file);
        }
        // Reset input so same file can be loaded again
        $(this).val('');
    });

    // Render all possible materials on initial load so the user
    // can pick and choose what they want to mine before running.
    function renderInitialMaterialsList() {
        initDefaultLocks();

        let outputHtml = '';
        Object.values(getCatalog()).forEach(item => {
            outputHtml += renderRow(Object.assign({ tally: 0, count: 0 }, item), !disabledItems.has(item.id));
        });

        $('#output').html(outputHtml);
        $('#toggle, #showHide').prop('disabled', false);
        updateSummary();
    }

    // Format a number with commas (e.g., 1234567 -> 1,234,567)
    function numberWithCommas(x) {
        if (isNaN(x)) return x;
        return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    // Populate the mine picker, then show the full list of minable materials.
    initMineControls();
    renderInitialMaterialsList();
});