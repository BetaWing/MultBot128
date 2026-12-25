var AutoTrain = class extends MultUtil {
    POWER_LIST = ['call_of_the_ocean', 'spartan_training', 'fertility_improvement'];
    GROUND_ORDER    = ['catapult', 'sword', 'archer', 'hoplite', 'slinger', 'rider', 'chariot'];
    NAVAL_ORDER     = ['small_transporter', 'bireme', 'trireme', 'attack_ship', 'big_transporter', 'demolition_ship', 'colonize_ship'];
    MYTHICAL_GROUND = ['minotaur', 'manticore', 'zyklop', 'harpy', 'medusa', 'centaur', 'cerberus', 'fury', 'griffin', 'calydonian_boar', 'satyr', 'spartoi', 'ladon', 'pegasus', 'godsent'];
    MYTHICAL_NAVAL  = ['sea_monster', 'siren'];

    DEFAULT_MIN_BATCH_RATIO = 0.9;
    MIN_BATCH_LEVELS = { 1: 0.05, 2: 0.1, 3: 0.9 };
    MIN_SPELL_STORAGE_RATIO = 0.85;

    SPELL_CONFIG = {
        naval:  { id: 'call_of_the_ocean',     god: 'poseidon', favorCost: 60 },
        ground: { id: 'fertility_improvement', god: 'hera',     favorCost: 80 },
    };

    MYTHICAL_GOD = {
        minotaur:         'zeus',
        manticore:        'zeus',
        zyklop:           'poseidon',
        sea_monster:      'poseidon',
        centaur:          'athena',
        pegasus:          'athena',
        harpy:            'hera',
        medusa:           'hera',
        cerberus:         'hades',
        fury:             'hades',
        griffin:          'artemis',
        calydonian_boar:  'artemis',
        satyr:            'aphrodite',
        siren:            'aphrodite',
        ladon:            'ares',
        spartoi:            'ares',
    };

    SHIFT_LEVELS = {
        catapult:           [5,   5],
        sword:              [200, 50],
        archer:             [200, 50],
        hoplite:            [200, 50],
        slinger:            [200, 50],
        rider:              [100, 25],
        chariot:            [100, 25],
        small_transporter:  [10,  5],
        bireme:             [50,  10],
        trireme:            [50,  10],
        attack_ship:        [50,  10],
        big_transporter:    [50,  10],
        demolition_ship:    [50,  10],
        colonize_ship:      [5,   1],
        minotaur:           [5,   1],
        manticore:          [5,   1],
        zyklop:             [5,   1],
        harpy:              [10,  2],
        medusa:             [10,  2],
        centaur:            [10,  2],
        cerberus:           [5,   1],
        fury:               [5,   1],
        griffin:            [5,   1],
        calydonian_boar:    [10,  2],
        satyr:              [10,  2],
        spartoi:            [20,  5],
        ladon:              [2,   1],
        pegasus:            [10,  2],
        sea_monster:        [2,   1],
        siren:              [10,  2],
        godsent:            [5,   1],
    };

    RESOURCE_BLOCK_COOLDOWN_MS = 60 * 1000;

    constructor(c, s) {
        super(c, s);

        this.spell = this.storage.load('at_spell', false);
        this.percentual = this.storage.load('at_per', 1);
        this.minBatchRatio = this.DEFAULT_MIN_BATCH_RATIO;
        this.storage.save('at_min_batch_ratio', this.minBatchRatio);
        this.city_troops = this.storage.load('troops', {});
        this.shiftHeld = false;
        this._trainBlockedUntil = {};

        const runMain = () => (typeof this.main === 'function' ? this.main() : Promise.resolve());
        this.interval = this.createGuardedInterval(runMain, this.getRandomDelay(1000, 10000));
    }

    _trainKey(town_id, unit) {
        return town_id + ':' + unit;
    }
    _isTrainBlocked(town_id, unit) {
        const until = this._trainBlockedUntil[this._trainKey(town_id, unit)];
        return !!(until && until > Date.now());
    }
    _blockTrain(town_id, unit, cooldownMs = this.RESOURCE_BLOCK_COOLDOWN_MS) {
        this._trainBlockedUntil[this._trainKey(town_id, unit)] = Date.now() + cooldownMs;
    }

    getRandomDelay(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    startInterval() {
        const randomDelay = this.getRandomDelay(1000, 10000);
        const runMain = () => (typeof this.main === 'function' ? this.main() : Promise.resolve());
        this.interval = this.createGuardedInterval(runMain, randomDelay);
    }

    settings = () => {
        requestAnimationFrame(() => {
            this.setPolisInSettings(uw.ITowns.getCurrentTown().id);
            this.updatePolisInSettings(uw.ITowns.getCurrentTown().id);
            this.handlePercentual(this.percentual);
            this.handleMinBatch(this._minBatchLevelFromRatio(this.minBatchRatio));
            this.handleSpell(this.spell);

            uw.$.Observer(uw.GameEvents.town.town_switch).subscribe(() => {
                this.setPolisInSettings(uw.ITowns.getCurrentTown().id);
                this.updatePolisInSettings(uw.ITowns.getCurrentTown().id);
            });

            uw.$('#troops_lvl_buttons').on('mousedown', e => {
                this.shiftHeld = e.shiftKey;
            });
        });

        return `
        <div class="game_border" style="margin-bottom: 20px">
            <div class="game_border_top"></div>
            <div class="game_border_bottom"></div>
            <div class="game_border_left"></div>
            <div class="game_border_right"></div>
            <div class="game_border_corner corner1"></div>
            <div class="game_border_corner corner2"></div>
            <div class="game_border_corner corner3"></div>
            <div class="game_border_corner corner4"></div>
            <div class="game_header bold" style="position: relative; cursor: pointer"> 
            <span style="z-index: 10; position: relative;"> ${this.t('at_settings')} </span>
            <span class="command_count"></span></div>

            <div class="split_content">
                <div style="padding: 5px;">
                ${this.getButtonHtml('train_passive', this.t('at_passive'), this.handleSpell, 0)}
                ${this.getButtonHtml('train_spell', this.t('at_spell'), this.handleSpell, 1)}
                </div>

                <div id="train_percentuals" style="padding: 5px;">
                ${this.getButtonHtml('train_percentuals_1', '80%', this.handlePercentual, 1)}
                ${this.getButtonHtml('train_percentuals_2', '90%', this.handlePercentual, 2)}
                ${this.getButtonHtml('train_percentuals_3', '100%', this.handlePercentual, 3)}
                </div>

                <div style="padding:0 5px 2px;font-size:10px;color:#5a3a0a;" title="${this.t('at_min_batch_tip')}">${this.t('at_min_batch_label')}</div>
                <div id="train_min_batch" style="padding: 5px;">
                ${this.getButtonHtml('train_min_batch_1', this.t('at_min_batch_fast'), this.handleMinBatch, 1)}
                ${this.getButtonHtml('train_min_batch_2', this.t('at_min_batch_normal'), this.handleMinBatch, 2)}
                ${this.getButtonHtml('train_min_batch_3', this.t('at_min_batch_big'), this.handleMinBatch, 3)}
                </div>
            </div>
        </div>

        <div class="game_border">
            <div class="game_border_top"></div>
            <div class="game_border_bottom"></div>
            <div class="game_border_left"></div>
            <div class="game_border_right"></div>
            <div class="game_border_corner corner1"></div>
            <div class="game_border_corner corner2"></div>
            <div class="game_border_corner corner3"></div>
            <div class="game_border_corner corner4"></div>
            <div id="auto_train_title" class="game_header bold" style="position: relative; cursor: pointer" onclick="window.multBot.autoTrain.trigger()"> 
                <span style="z-index: 10; position: relative;">${this.t('at_title')} </span>
                <button type="button" onclick="event.stopPropagation(); window.multBot.autoTrain.applyMinMaxPreset();" style="position: relative; z-index: 20; margin-left: 10px; font-size: 10px; cursor: pointer;">
                    66 BT / 263 Bigas / 1056 Arq
                </button>
                <button type="button" onclick="event.stopPropagation(); window.multBot.autoTrain.applyFastPreset();" style="position: relative; z-index: 20; margin-left: 6px; font-size: 10px; cursor: pointer;">
                    123 BTR / 244 Bigas / 979 Arq
                </button>
                <button type="button" onclick="event.stopPropagation(); window.multBot.autoTrain.applyFastPreset2();" style="position: relative; z-index: 20; margin-left: 6px; font-size: 10px; cursor: pointer;">
                    139 BTR / 336 Bigas / 880 Arq
                </button>
                <div style="position: absolute; right: 10px; top: 4px; font-size: 10px; z-index: 10"> ${this.t('click_to_reset')} </div>
                <span class="command_count"></span>
            </div>
            <div id="troops_lvl_buttons"></div>    
        </div>
    `;
    };

    handleSpell = e => {
        e = !!e;
        if (this.spell != e) {
            this.spell = e;
            this.storage.save('at_spell', e);
        }
        if (e) {
            uw.$('#train_passive').addClass('disabled');
            uw.$('#train_spell').removeClass('disabled');
        } else {
            uw.$('#train_passive').removeClass('disabled');
            uw.$('#train_spell').addClass('disabled');
        }
    };

    handlePercentual = n => {
        let box = uw.$('#train_percentuals');
        let buttons = box.find('.button_new');
        buttons.addClass('disabled');
        uw.$(`#train_percentuals_${n}`).removeClass('disabled');
        if (this.percentual != n) {
            this.percentual = n;
            this.storage.save('at_per', n);
        }
    };

    _minBatchLevelFromRatio = ratio => {
        let best = 3, bestDiff = Infinity;
        for (const [level, r] of Object.entries(this.MIN_BATCH_LEVELS)) {
            const diff = Math.abs(r - ratio);
            if (diff < bestDiff) { bestDiff = diff; best = Number(level); }
        }
        return best;
    };

    handleMinBatch = n => {
        let box = uw.$('#train_min_batch');
        let buttons = box.find('.button_new');
        buttons.addClass('disabled');
        uw.$(`#train_min_batch_${n}`).removeClass('disabled');
        const ratio = this.MIN_BATCH_LEVELS[n] ?? this.DEFAULT_MIN_BATCH_RATIO;
        if (this.minBatchRatio != ratio) {
            this.minBatchRatio = ratio;
            this.storage.save('at_min_batch_ratio', ratio);
        }
    };

    getTotalPopulation = town_id => {
        const town = uw.ITowns.towns[town_id];
        const data = uw.GameData.units;
        const { models: orders } = town.getUnitOrdersCollection();

        let used = 0;
        for (let order of orders) {
            used += data[order.attributes.unit_type].population * (order.attributes.units_left / order.attributes.count) * order.attributes.count;
        }
        let units = town.units();
        for (let unit of Object.keys(units)) {
            used += data[unit].population * units[unit];
        }
        let outher = town.unitsOuter();
        for (let out of Object.keys(outher)) {
            used += data[out].population * outher[out];
        }
        return town.getAvailablePopulation() + used;
    };

    _getFavor = (town_id) => {
        try {
            return uw.ITowns.towns[town_id]?.resources?.()?.favor ?? 0;
        } catch (e) { return 0; }
    };

    _isMythical = (troop) => {
        return this.MYTHICAL_GROUND.includes(troop) || this.MYTHICAL_NAVAL.includes(troop);
    };

    _getTownGod = (town_id) => {
        try {
            return uw.ITowns.towns[town_id]?.god?.() ?? null;
        } catch (e) {
            return null;
        }
    };

    _getMythGod = (troop) => {
        return uw.GameData.units[troop]?.god_id ?? this.MYTHICAL_GOD[troop] ?? null;
    };

    _isWrongGodMythical = (troop, town_id) => {
        if (!this._isMythical(troop)) return false;
        const requiredGod = this._getMythGod(troop);
        if (requiredGod === 'all') return false;
        const townGod = this._getTownGod(town_id);
        if (!requiredGod || !townGod) return true;
        return townGod !== requiredGod;
    };

    setPolisInSettings = town_id => {
        let town = uw.ITowns.towns[town_id];
        let researches = town.researches().attributes;
        let buildings = town.buildings().attributes;

        const isGray = troop => {
            if (this._isMythical(troop)) {
                return this._isWrongGodMythical(troop, town_id);
            }

            if (!this.REQUIREMENTS.hasOwnProperty(troop)) {
                return true;
            }

            const { research, building, level } = this.REQUIREMENTS[troop];
            if (research && !researches[research]) return true;
            if (building && buildings[building] < level) return true;
            return false;
        };

        const getTroopHtml = (troop) => {
            let gray = isGray(troop);

            if (gray) {
                return `
                <div class="auto_build_box">
                    <div class="unit_icon50x50 ${troop}" style="filter: grayscale(1);"></div>
                </div>
                `;
            }
            return `
                <div class="auto_build_box">
                <div class="unit_icon50x50 ${troop}" onclick="window.multBot.autoTrain.editTroopCount(${town_id}, '${troop}', 0)" style="cursor: pointer">
                    <div class="auto_build_up_arrow" onclick="event.stopPropagation(); window.multBot.autoTrain.editTroopCount(${town_id}, '${troop}', 1)" ></div>
                    <div class="auto_build_down_arrow" onclick="event.stopPropagation(); window.multBot.autoTrain.editTroopCount(${town_id}, '${troop}', -1)"></div>
                    <p style="color: red" id="troop_lvl_${troop}" class="auto_build_lvl"> 0 <p>
                </div>
            </div>`;
        };

        uw.$('#troops_lvl_buttons').html(`
        <div id="troops_settings_${town_id}">
            <div style="width: 600px; margin-bottom: 3px; display: inline-flex">
            <a class="gp_town_link" href="${this.escapeHtml(town.getLinkFragment())}">${this.escapeHtml(town.getName())}</a>
            <p style="font-weight: bold; margin: 0px 5px"> [${town.getPoints()} pts] </p>
            <p style="font-weight: bold; margin: 0px 5px"> </p>
            <div class="population_icon_bot">
                <p id="troops_lvl_population"> ${this.getTotalPopulation(town_id)} <p>
            </div>
            </div>
            <div style="width: 831px; display: inline-flex; gap: 1px;">
            ${getTroopHtml('sword')}
            ${getTroopHtml('archer')}
            ${getTroopHtml('hoplite')}
            ${getTroopHtml('slinger')}
            ${getTroopHtml('rider')}
            ${getTroopHtml('chariot')}
            ${getTroopHtml('catapult')}

            ${getTroopHtml('big_transporter')}
            ${getTroopHtml('small_transporter')}
            ${getTroopHtml('bireme')}
            ${getTroopHtml('demolition_ship')}
            ${getTroopHtml('attack_ship')}
            ${getTroopHtml('trireme')}
            ${getTroopHtml('colonize_ship')}
            </div>
            <div style="width: 831px; display: inline-flex; gap: 1px; margin-top: 4px; border-top: 1px solid rgba(0,0,0,0.15); padding-top: 4px;">
            ${getTroopHtml('minotaur')}
            ${getTroopHtml('manticore')}
            ${getTroopHtml('zyklop')}
            ${getTroopHtml('harpy')}
            ${getTroopHtml('medusa')}
            ${getTroopHtml('centaur')}
            ${getTroopHtml('pegasus')}
            ${getTroopHtml('cerberus')}
            ${getTroopHtml('fury')}
            ${getTroopHtml('griffin')}
            ${getTroopHtml('calydonian_boar')}
            ${getTroopHtml('satyr')}
            ${getTroopHtml('spartoi')}
            ${getTroopHtml('ladon')}
            ${getTroopHtml('sea_monster')}
            ${getTroopHtml('siren')}
            ${getTroopHtml('godsent')}
            </div>
        </div>`);
    };

    editTroopCount = (town_id, troop, count) => {
        if (this._isWrongGodMythical(troop, town_id)) return;

        clearInterval(this.interval);
        const runMain = () => (typeof this.main === 'function' ? this.main() : Promise.resolve());
        this.interval = this.createGuardedInterval(runMain, 2345);

        const { units } = uw.GameData;
        const { city_troops } = this;

        if (!city_troops.hasOwnProperty(town_id)) city_troops[town_id] = {};

        if (count) {
            const index = count > 0 ? 0 : 1;
            const levels = this.SHIFT_LEVELS[troop] ?? [10, 5];
            count = this.shiftHeld ? count * levels[index] : count;
        } else {
            count = 10000;
        }

        const total_pop = this.getTotalPopulation(town_id);
        const used_pop = this.countPopulation(this.city_troops[town_id]);
        const unit_pop = units[troop]?.population ?? 1;
        if (total_pop - used_pop < unit_pop * count) count = parseInt((total_pop - used_pop) / unit_pop);

        if (troop in city_troops[town_id]) city_troops[town_id][troop] += count;
        else city_troops[town_id][troop] = count;

        if (city_troops[town_id][troop] <= 0) delete city_troops[town_id][troop];
        if (uw.$.isEmptyObject(city_troops[town_id])) delete this.city_troops[town_id];

        this.updatePolisInSettings(town_id);
        this.storage.save('troops', this.city_troops);
    };

    setTroopTarget = (town_id, troop, count) => {
        if (!this.city_troops[town_id]) this.city_troops[town_id] = {};
        if (count > 0) this.city_troops[town_id][troop] = count;
        else delete this.city_troops[town_id][troop];
        if (uw.$.isEmptyObject(this.city_troops[town_id])) delete this.city_troops[town_id];
        this.storage.save('troops', this.city_troops);
    };

    updatePolisInSettings = town_id => {
        const { units } = uw.GameData;
        const cityTroops = this.city_troops[town_id];

        Object.keys(units).forEach(troop => {
            const guiCount = cityTroops?.[troop] ?? 0;
            const selector = `#troops_settings_${town_id} #troop_lvl_${troop}`;

            if (guiCount > 0) uw.$(selector).css('color', 'orange').text(guiCount);
            else uw.$(selector).css('color', '').text('-');
        });

        const isTownActive = this.city_troops[town_id];
        uw.$('#auto_train_title').css('filter', isTownActive ? 'brightness(100%) saturate(186%) hue-rotate(241deg)' : '');
    };

    _applyPreset = (preset) => {
        const town = uw.ITowns.getCurrentTown();
        const town_id = town.getId();

        const total_pop = this.getTotalPopulation(town_id);
        const { units } = uw.GameData;

        this.city_troops[town_id] = {};
        let remainingPop = total_pop;

        for (const [troop, desiredCount] of Object.entries(preset)) {
            const unitPop = units[troop]?.population ?? 1;
            const maxPossible = Math.max(0, Math.floor(remainingPop / unitPop));
            const finalCount = Math.min(desiredCount, maxPossible);

            if (finalCount > 0) {
                this.city_troops[town_id][troop] = finalCount;
                remainingPop -= finalCount * unitPop;
            }
        }

        if (uw.$.isEmptyObject(this.city_troops[town_id])) {
            delete this.city_troops[town_id];
        }

        clearInterval(this.interval);
        const runMain = () => (typeof this.main === 'function' ? this.main() : Promise.resolve());
        this.interval = this.createGuardedInterval(runMain, 2345);

        this.updatePolisInSettings(town_id);
        this.storage.save('troops', this.city_troops);
    };

    applyMinMaxPreset = () => {
        this._applyPreset({
            big_transporter: 66,
            chariot: 263,
            archer: 1056,
        });
    };

    applyFastPreset = () => {
        this._applyPreset({
            small_transporter: 123,
            chariot: 244,
            archer: 979,
        });
    };
    
    applyFastPreset2 = () => {
        this._applyPreset({
            small_transporter: 139,
            chariot: 336,
            archer: 880,
        });
    };

    trigger = () => {
        const town = uw.ITowns.getCurrentTown();
        const town_id = town.getId();
        if (this.city_troops[town_id]) {
            delete this.city_troops[town_id];
            [...this.NAVAL_ORDER, ...this.GROUND_ORDER, ...this.MYTHICAL_GROUND, ...this.MYTHICAL_NAVAL].forEach(troop => {
                const selector = `#troops_settings_${town_id} #troop_lvl_${troop}`;
                uw.$(selector).css('color', '').text('-');
            });
            uw.$('#auto_train_title').css('filter', '');
            this.storage.save('troops', this.city_troops);
        }
    };

    getUnitOrdersCount = (type, town_id) => {
        const town = uw.ITowns.getTown(town_id);
        return town.getUnitOrdersCollection().where({ kind: type }).length;
    };

    getBatchStorageRatio = (troop, count, town_id) => {
        const town = uw.ITowns?.getTown?.(town_id);
        const unitData = uw.GameData?.units?.[troop];
        const storageCap = Number(town?.resources?.()?.storage) || 0;
        if (!town || !unitData || storageCap <= 0 || count <= 0) return 0;

        const discount = uw.GeneralModifications?.getUnitBuildResourcesModification?.(town_id, unitData) ?? 1;
        const { wood = 0, stone = 0, iron = 0 } = unitData.resources || {};

        const maxSpent = Math.max(
            Math.round(wood * discount) * count,
            Math.round(stone * discount) * count,
            Math.round(iron * discount) * count
        );

        return maxSpent / storageCap;
    };

    getTroopCount = (troop, town_id) => {
        const town = uw.ITowns.getTown(town_id);
        if (!this.city_troops[town_id]?.[troop]) return 0;

        const unitData = uw.GameData.units[troop];
        if (!unitData) return 0;

        let count = this.city_troops[town_id][troop];
        for (let order of town.getUnitOrdersCollection().models) {
            if (order.attributes.unit_type === troop) count -= order.attributes.count;
        }
        const townUnits  = town.units();
        const outerUnits = town.unitsOuter();
        if (townUnits[troop])  count -= townUnits[troop];
        if (outerUnits[troop]) count -= outerUnits[troop];
        if (count <= 0) return 0;

        const resources = town.resources();
        const discount  = uw.GeneralModifications.getUnitBuildResourcesModification(town_id, unitData);
        const { wood, stone, iron } = unitData.resources;

        let byResources;
        if (wood === 0 && stone === 0 && iron === 0) {
            byResources = count;
        } else {
            byResources = parseInt(Math.min(
                resources.wood  / Math.round(wood  * discount),
                resources.stone / Math.round(stone * discount),
                resources.iron  / Math.round(iron  * discount)
            ));
        }
        if (byResources <= 0) return -1;

        let byFavor = count;
        if (this._isMythical(troop) && unitData.favor > 0) {
            const favor = this._getFavor(town_id);
            byFavor = Math.floor(favor / unitData.favor);
            if (byFavor <= 0) return -1;
        }

        const byPop = parseInt(resources.population / unitData.population);
        if (byPop <= 0) return -1;

        const pct = [0.8, 0.9, 1.0][(this.percentual ?? 1) - 1] ?? 0.85;
        let byStorage = count;
        if (wood > 0 || stone > 0 || iron > 0) {
            byStorage = parseInt(Math.min(
                resources.storage / (wood  * discount),
                resources.storage / (stone * discount),
                resources.storage / (iron  * discount)
            ) * pct);
        }

        const toRecruit = Math.min(count, byResources, byFavor, byPop, byStorage);
        if (toRecruit <= 0) return -1;

        if (wood > 0 || stone > 0 || iron > 0) {
            const minWorthwhile = Math.max(1, Math.floor(byStorage * this.minBatchRatio));
            if (toRecruit < minWorthwhile && toRecruit < count) return -1;
        }

        return toRecruit;
    };

    _hasPowerActive = (town_id, power_id) => {
        try {
            const town = uw.ITowns?.towns?.[town_id] ?? uw.ITowns?.getTown?.(town_id);
            const nowSec = Math.floor(Date.now() / 1000);
            const townModels = town?.getCastedPowersCollection?.()?.models || [];
            if (townModels.some(p => {
                const a = p?.attributes || p;
                return a?.power_id === power_id && (!a?.end_at || Number(a.end_at) > nowSec);
            })) {
                return true;
            }

            const { fragments } = uw.MM.getFirstTownAgnosticCollectionByName('CastedPowers');
            const models = fragments?.[town_id]?.models ?? [];
            return models.some(p => {
                const a = p?.attributes || p;
                return a?.power_id === power_id && (!a?.end_at || Number(a.end_at) > nowSec);
            });
        } catch (e) {
            return false;
        }
    };

    _getGlobalFavor = (god) => {
        try {
            if (!god) return 0;
            const key = String(god).toLowerCase();
            const godsAttr = uw.ITowns?.player_gods?.attributes;

            if (godsAttr) {
                const specificKey = `${key}_favor`;
                if (typeof godsAttr[specificKey] !== 'undefined') {
                    return Number(godsAttr[specificKey] || 0);
                }
                if (godsAttr[key] && typeof godsAttr[key].favor !== 'undefined') {
                    return Number(godsAttr[key].favor || 0);
                }
                if (typeof godsAttr.favor !== 'undefined') {
                    return Number(godsAttr.favor || 0);
                }
            }

            return Number(uw.ITowns?.getCurrentTown()?.gods?.()?.[key]?.favor ?? 0);
        } catch (e) {
            return 0;
        }
    };

    ensureSpellBeforeTrain = async (type, town_id) => {
        const cfg = this.SPELL_CONFIG[type];
        if (!cfg) return false;

        if (this._hasPowerActive(town_id, cfg.id)) return true;
        if (this._getGlobalFavor(cfg.god) < cfg.favorCost) return false;

        const townIdNum = Number(town_id);

        return await new Promise((resolve) => {
            try {
                uw.gpAjax.ajaxPost('frontend_bridge', 'execute', {
                    model_url: 'CastedPowers',
                    action_name: 'cast',
                    captcha: null,
                    arguments: { power_id: cfg.id, target_id: townIdNum },
                    town_id: townIdNum,
                    nl_init: true,
                }, true, {
                    success: (_, resp) => {
                        if (resp?.error) {
                            this.console.log(`[AutoTrain] Erro ao lançar ${cfg.id}: ${resp.error}`);
                            resolve(false);
                            return;
                        }
                        this.console.log(`[AutoTrain] Feitiço ${cfg.id} lançado na cidade ${uw.ITowns.towns[townIdNum]?.getName?.() ?? townIdNum}`);
                        resolve(true);
                    },
                    error: (_, resp) => {
                        const errMsg = resp?.error || resp?.message || 'Falha no pedido de feitiço';
                        this.console.log(`[AutoTrain] Erro ao lançar ${cfg.id}: ${errMsg}`);
                        resolve(false);
                    },
                });
            } catch (e) {
                this.console.log(`[AutoTrain] Erro ao lançar ${cfg.id}: ${e?.message ?? e}`);
                resolve(false);
            }
        });
    };

    checkPolis = async (type, town_id) => {
        const order_count = this.getUnitOrdersCount(type, town_id);
        if (order_count > 6) return 0;

        const troops = this.city_troops[town_id];
        if (!troops) return 0;

        const normalOrder   = type === 'naval' ? this.NAVAL_ORDER : this.GROUND_ORDER;
        const mythicalOrder = type === 'naval' ? this.MYTHICAL_NAVAL : this.MYTHICAL_GROUND;
        const unitOrder = [...normalOrder, ...mythicalOrder];

        for (const unit of unitOrder) {
            if (!troops[unit]) continue;
            if (this._isWrongGodMythical(unit, town_id)) continue;
            if (this._isTrainBlocked(town_id, unit)) continue;
            let count = this.getTroopCount(unit, town_id);
            if (count === 0) continue;
            if (count < 0) continue;
            try {
                if (this.getBatchStorageRatio(unit, count, town_id) >= this.MIN_SPELL_STORAGE_RATIO) {
                    await this.ensureSpellBeforeTrain(type, town_id);
                    const updatedCount = this.getTroopCount(unit, town_id);
                    if (updatedCount > 0) count = updatedCount;
                }
                await this.buildPost(town_id, unit, count);
            } catch (err) {
                console.warn('[AutoTrain] Aviso ao recrutar:', err);
            }
            return true;
        }
        return 0;
    };

    getPowerActive = () => {
        const { fragments } = uw.MM.getFirstTownAgnosticCollectionByName('CastedPowers');
        let towns_list = [];
        for (let town_id in this.city_troops) {
            const { models } = fragments[town_id];
            for (let power of models) {
                let { attributes } = power;
                if (this.POWER_LIST.includes(attributes.power_id)) {
                    towns_list.push(town_id);
                    break;
                }
            }
        }
        return towns_list;
    };

    buildPost = async (town_id, unit, count) => {
        const isNaval = this.NAVAL_ORDER.includes(unit) || this.MYTHICAL_NAVAL.includes(unit);
        const endpoint = isNaval ? 'building_docks' : 'building_barracks';

        const data = {
            unit_id: unit,
            amount: count,
            town_id: town_id,
        };

        this.console.log(this.t('at_recruiting_log', {
            town: uw.ITowns.towns[town_id].getName(),
            count,
            unit: this.getGameName('unit', unit),
            endpoint,
        }));

        try {
            const res = await this.ajaxPostWithTimeout(endpoint, 'build', data);
            if (res && res.error) {
                this._blockTrain(town_id, unit, 5 * 60 * 1000);
                if (!this.isResourceOrCapacityMessage(res.error)) {
                    this.console.log('[AutoTrain] ' + this.t('error') + ': ' + res.error);
                }
            }
        } catch (e) {
            this._blockTrain(town_id, unit, 5 * 60 * 1000);
            this.console.log('[AutoTrain] ' + this.t('error') + ': ' + (e?.message ?? e));
        }
    };

    getActiveList = () => {
        if (!this.spell) return Object.keys(this.city_troops);
        return this.getPowerActive();
    };

    main = async () => {
        const towns = this.getActiveList?.() ?? [];
        for (const town_id of towns) {
            if (!uw.ITowns?.towns?.[town_id]) continue;
            await this.checkPolis('ground', town_id);
            await this.checkPolis('naval', town_id);
            await new Promise(r => setTimeout(r, 300));
        }
    };
};
