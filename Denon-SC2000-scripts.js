/**
 * Required controller object for Mixxx.
 *
 * Connected by the functionprefix attribute in the midi.xml file.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
var DnSc2000 = {};

// MIDI 1.0 Channel Voice message classes (status byte high nibble), in spec order.
const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const CONTROL_CHANGE = 0xB0;
const PITCH_BEND = 0xE0;
const ENCODER_LEFT_TURN = 0X7F;
const ENCODER_BALANCE = 0X40;
const ENCODER_RIGHT_TURN = 0X00;

const LED_ON = 0x4A;
const LED_OFF = 0x4B;

const VALUE_ON = 0X40;

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*      Hardware layout — Element objects (AGENTS.md section 3)     *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Base of the hardware layout: the shared Element class (standard
 * section 3). One Element per control number and 1-based MIDI channel,
 * computing the per-signal-class status words once. Verbatim the
 * VCI-400 class, so the Element contract stays identical across all
 * mappings.
 */
DnSc2000.midiMapBase = function () {
    this.Element = function (midiChannel, controlNumber) {
        let midiIncrement = midiChannel - 1;
        this.controlNumber = controlNumber;
        // MIDI 1.0 Channel Voice status getters, in spec order.
        this.noteOff = NOTE_OFF + midiIncrement;
        this.noteOn = NOTE_ON + midiIncrement;
        this.controlChange = CONTROL_CHANGE + midiIncrement;
        this.pitchBend = PITCH_BEND + midiIncrement;
    };
};

/**
 * Controller base of the DN-SC2000 maps: the per-side plan, held
 * exactly once; plan only, the concrete maps below own the Element
 * tables.
 *
 * Channel conventions all agree on the human 1-based numbers: the
 * midiChannel setting stores the human channel number (like its option
 * labels), and the Element class counts 1-based (the status-byte low
 * nibble plus one), so the blue side reads the setting directly and
 * the red side is one channel up.
 */
DnSc2000.midiMapBaseDN = function (instance) {
    this.prototype = DnSc2000.midiMapBase;
    this.prototype.call(this);

    const CHANNEL_BLUE = parseInt(engine.getSetting("midiChannel"));
    const CHANNEL_RED = CHANNEL_BLUE + 1;
    const MIDI_CHANNELS = {
        'A': CHANNEL_BLUE,
        'B': CHANNEL_RED,
    };
    const DECK_SETTINGS = {
        'A': "blueDeck",
        'B': "redDeck",
    };

    this.channel = MIDI_CHANNELS[instance];
    this.instance = instance;
    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(DECK_SETTINGS[instance]));
    };
};

/**
 * The per-side deck map: the deck section of one control side, the
 * shift entry included like the VCI's midiMapDecks.
 */
DnSc2000.midiMapDecks = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    this.input = {
        'shift': new this.Element(this.channel, 0x60),
        // loop
        'loopIn': new this.Element(this.channel, 0x37),
        'loopOut': new this.Element(this.channel, 0x39),
        'minus': new this.Element(this.channel, 0x69),
        'plus': new this.Element(this.channel, 0x6A),
        'autoLoop': new this.Element(this.channel, 0x1D),
        'filterTurn': new this.Element(this.channel, 0x5D),
        'filterClick': new this.Element(this.channel, 0x68),
        // hot-cues
        'hotCue1': new this.Element(this.channel, 0x17),
        'hotCue2': new this.Element(this.channel, 0x18),
        'hotCue3': new this.Element(this.channel, 0x19),
        'hotCue4': new this.Element(this.channel, 0x20),
        'hotCue5': new this.Element(this.channel, 0x21),
        'hotCue6': new this.Element(this.channel, 0x22),
        'hotCue7': new this.Element(this.channel, 0x23),
        'hotCue8': new this.Element(this.channel, 0x24),
        // transport
        'backward': new this.Element(this.channel, 0x11),
        'forward': new this.Element(this.channel, 0x10),
        'cue': new this.Element(this.channel, 0x42),
        'play': new this.Element(this.channel, 0x43),
        'jogWheel': new this.Element(this.channel, 0x51),
        // fx
        'fxOn1': new this.Element(this.channel, 0x56),
        'fxOn2': new this.Element(this.channel, 0x57),
        // settings
        'keyLock': new this.Element(this.channel, 0x06),
        'sync': new this.Element(this.channel, 0x6B),
        // pitch
        'pitchBendDown': new this.Element(this.channel, 0x0D),
        'pitchBendUp': new this.Element(this.channel, 0x0C),
        'pitch': new this.Element(this.channel, 0x5F),
    };

    this.output = {
        'fxOn1': 0x5A,
        'fxOn2': 0x5B,
        'keyLock': 0x08,
        'sync': 0x09,
        'hotCue1': 0x11,
        'hotCue2': 0x13,
        'hotCue3': 0x15,
        'hotCue4': 0x17,
        'hotCue5': 0x19,
        'hotCue6': 0x1B,
        'hotCue7': 0x1D,
        'hotCue8': 0x20,
        'loopIn': 0x24,
        'loopOut': 0x40,
        'autoLoop': 0x2B,
        'cue': 0x26,
        'play': 0x27,
    };
};

/**
 * The per-side library map: the library section of one control side.
 */
DnSc2000.midiMapLibrary = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    this.input = {
        'browse': new this.Element(this.channel, 0x64),
        'previous': new this.Element(this.channel, 0x30),
        'browseTurn': new this.Element(this.channel, 0x54),
        'browseClick': new this.Element(this.channel, 0x28),
        'next': new this.Element(this.channel, 0x29),
        'duplicate': new this.Element(this.channel, 0x65),
    };
};

/**
 * The per-side fx unit 1 map: the fx section of one control side,
 * unit number via getGroupNumber().
 */
DnSc2000.midiMapFX1 = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    const FX_UNIT_SETTINGS = {
        'A': "blueDeckFx1",
        'B': "redDeckFx1",
    };

    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(FX_UNIT_SETTINGS[instance]));
    };

    this.input = {
        'dryWetTurn': new this.Element(this.channel, 0x55),
        'param1Turn': new this.Element(this.channel, 0x56),
        'param2Turn': new this.Element(this.channel, 0x57),
        'param3Turn': new this.Element(this.channel, 0x58),
        'dryWetClick': new this.Element(this.channel, 0x15),
        'param1Click': new this.Element(this.channel, 0x12),
        'param2Click': new this.Element(this.channel, 0x13),
        'param3Click': new this.Element(this.channel, 0x14),
    };

    this.output = {
        'dryWet': 0x5C,
        'param1': 0x5D,
        'param2': 0x5E,
        'param3': 0x5F,
    };
};

/**
 * The per-side fx unit 2 map: the fx section of one control side,
 * unit number via getGroupNumber().
 */
DnSc2000.midiMapFX2 = function (instance) {
    this.prototype = DnSc2000.midiMapBaseDN;
    this.prototype.call(this, instance);

    const FX_UNIT_SETTINGS = {
        'A': "blueDeckFx2",
        'B': "redDeckFx2",
    };

    this.getGroupNumber = function () {
        return parseInt(engine.getSetting(FX_UNIT_SETTINGS[instance]));
    };

    this.input = {
        'dryWetTurn': new this.Element(this.channel, 0x59),
        'param1Turn': new this.Element(this.channel, 0x5A),
        'param2Turn': new this.Element(this.channel, 0x5B),
        'param3Turn': new this.Element(this.channel, 0x5C),
        'dryWetClick': new this.Element(this.channel, 0x55),
        'param1Click': new this.Element(this.channel, 0x52),
        'param2Click': new this.Element(this.channel, 0x53),
        'param3Click': new this.Element(this.channel, 0x54),
    };

    this.output = {
        'dryWet': 0x60,
        'param1': 0x61,
        'param2': 0x62,
        'param3': 0x63,
    };
};

/**
 * The only place map instances are built (standard section 3):
 * constructs each instance on first request and caches it, so every
 * consumer of a channel plan receives the same instance. A MIDI map
 * is the controller's passive message table; the mapping itself
 * lives in the components.
 */
DnSc2000.factory = {
    getMidiMap: function(type, instance){
        if (typeof(this.midiMapStorage) === 'undefined') {
            this.midiMapStorage = [];
        }
        if (typeof(instance) !== 'undefined') {
            return this.getMidiMapForInstance(type, instance);
        }
        if (typeof(this.midiMapStorage[type]) === 'undefined') {
            this.midiMapStorage[type] = new DnSc2000[type];
        }
        return this.midiMapStorage[type];
    },
    getMidiMapForInstance: function (type, instance) {
        if (typeof(this.midiMapStorage[type]) === 'undefined') {
            this.midiMapStorage[type] = [];
        }
        if (typeof(this.midiMapStorage[type][instance]) === 'undefined') {
            this.midiMapStorage[type][instance] = new DnSc2000[type](instance);
        }
        return this.midiMapStorage[type][instance];
    }
};

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                Required  Mixxx javascript methods                *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Required Mixxx init function.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
DnSc2000.init = function () {
    this.globalA = new DnSc2000.Global(this.factory.getMidiMap('midiMapDecks', 'A'));
    this.globalB = new DnSc2000.Global(this.factory.getMidiMap('midiMapDecks', 'B'));

    this.libraryA = new DnSc2000.Library(this.factory.getMidiMap('midiMapLibrary', 'A'));
    this.libraryB = new DnSc2000.Library(this.factory.getMidiMap('midiMapLibrary', 'B'));

    this.deckA = new DnSc2000.Deck(this.factory.getMidiMap('midiMapDecks', 'A'));
    this.deckB = new DnSc2000.Deck(this.factory.getMidiMap('midiMapDecks', 'B'));

    this.fxA = new DnSc2000.FX();
    this.fxA.fxUnit1 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX1', 'A'));
    this.fxA.fxUnit2 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX2', 'A'));

    this.fxB = new DnSc2000.FX();
    this.fxB.fxUnit1 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX1', 'B'));
    this.fxB.fxUnit2 = new DnSc2000.EffectUnit(this.factory.getMidiMap('midiMapFX2', 'B'));

    this.globalA.shiftButton.registerComponent(this.libraryA);
    this.globalB.shiftButton.registerComponent(this.libraryB);
    this.globalB.shiftButton.registerComponent(this.deckA);
    this.globalB.shiftButton.registerComponent(this.deckB);
    this.globalB.shiftButton.registerComponent(this.fxA);
    this.globalB.shiftButton.registerComponent(this.fxB);
};

/**
 * Required Mixxx shutdown function.
 *
 * @see https://github.com/mixxxdj/mixxx/wiki/Midi-Scripting#script-file-header
 */
DnSc2000.shutdown = function () {
    this.libraryA.shutdown();
    this.libraryB.shutdown();
    this.deckA.shutdown();
    this.deckB.shutdown();
    this.fxA.shutdown();
    this.fxB.shutdown();
};

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*           Components JS implementation: FX containers            *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.EffectUnit = function(midiMap) {
    const INPUT = midiMap.input;
    const OUTPUT = midiMap.output;
    const UNIT_NUMBER = midiMap.getGroupNumber();
    const STEP_SIZE = 0.05

    this.dryWet = new components.Encoder({
        midiIn: [INPUT.dryWetTurn.controlChange, INPUT.dryWetTurn.controlNumber],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT_TURN) {
                this.inSetParameter(this.inGetParameter() + STEP_SIZE);
            } else if (value === ENCODER_LEFT_TURN) {
                this.inSetParameter(this.inGetParameter() - STEP_SIZE);
            }
        },
        unshift: function () {
            this.inKey = "mix";
        },
        shift: function () {
            this.inKey = "chain_preset_selector";
        },
    });

    this.dryWetClick = new components.Button({
        midiIn: [[INPUT.dryWetClick.noteOn, INPUT.dryWetClick.controlNumber], [INPUT.dryWetClick.noteOff, INPUT.dryWetClick.controlNumber]],
        midiOut: [INPUT.dryWetTurn.controlChange, LED_ON],
        type: components.Button.prototype.types.toggle,
        unshift: function () {
            this.inKey = "group_[Headphone]_enable";
            this.outKey = "group_[Headphone]_enable";
        },
        shift: function () {
            this.inKey = "mix_mode";
            this.outKey = "mix_mode";
        },
        led: OUTPUT.dryWet,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    for (let i = 1; i <= 3; i++) {
        this['param' + i + 'Turn']= new components.Encoder({
            midiIn: [INPUT['param' + i + 'Turn'].controlChange, INPUT['param' + i + 'Turn'].controlNumber],
            inKey: 'meta',
            input: function (channel, control, value) {
                if (value === ENCODER_RIGHT_TURN) {
                    this.inSetParameter(this.inGetParameter() + STEP_SIZE);
                } else if (value === ENCODER_LEFT_TURN) {
                    this.inSetParameter(this.inGetParameter() - STEP_SIZE);
                }
            },
            group: `[EffectRack1_EffectUnit${UNIT_NUMBER}_Effect${i}]`,
            unshift: function () {
                this.inKey = "meta";
            },
            shift: function () {
                this.inKey = "effect_selector";
            },
        });

        this['param' + i + 'Click'] = new components.Button({
            midiIn: [[INPUT['param' + i + 'Click'].noteOn, INPUT['param' + i + 'Click'].controlNumber], [INPUT['param' + i + 'Click'].noteOff, INPUT['param' + i + 'Click'].controlNumber]],
            midiOut: [INPUT['param' + i + 'Turn'].controlChange, LED_ON],
            inKey: 'enabled',
            outKey: 'enabled',
            group: `[EffectRack1_EffectUnit${UNIT_NUMBER}_Effect${i}]`,
            type: components.Button.prototype.types.toggle,
            led: OUTPUT['param' + i],
            outValueScale: DnSc2000.replacements.ledOutValueScale,
        });
    }

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[EffectRack1_EffectUnit" + UNIT_NUMBER + "]";
        }
    });

};
DnSc2000.EffectUnit.prototype = new components.ComponentContainer();

/**
 * FX section container: layout structure only; the per-unit EffectUnit
 * children are constructed at init and assigned here.
 */
DnSc2000.FX = function () {};
DnSc2000.FX.prototype = new components.ComponentContainer();

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*   Components JS implementation: Global and Library containers    *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.Global = function(midiMap) {

    const INPUT = midiMap.input;

    this.shiftButton = new DnSc2000.ShiftButton({
        midiIn: [[INPUT.shift.noteOn, INPUT.shift.controlNumber], [INPUT.shift.noteOff, INPUT.shift.controlNumber]],
    });

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[Global]";
        }
    });

};
DnSc2000.Global.prototype = new components.ComponentContainer();


/**
 * Constructor for the library group controls in mixxx.
 */
DnSc2000.Library = function(midiMap) {
    const INPUT = midiMap.input;

    this.browseButton = new components.Button({
        midiIn: [INPUT.browse.noteOn, INPUT.browse.controlNumber],
        inKey: 'clear_search',
    });

    this.focusBackward = new components.Button({
        midiIn: [INPUT.previous.noteOn, INPUT.previous.controlNumber],
        inKey: 'MoveFocusBackward',
    });

    this.browseTurn = new components.Encoder({
        midiIn: [INPUT.browseTurn.controlChange, INPUT.browseTurn.controlNumber],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT_TURN) {
                this.inSetParameter(1);
            } else if (value === ENCODER_LEFT_TURN) {
                this.inSetParameter(- 1);
            }
        },
        unshift: function() {
            this.inKey = "MoveVertical";
        },
        shift: function() {
            this.inKey = "MoveHorizontal";
        }
    });

    this.browseClick = new components.Button({
        midiIn: [INPUT.browseClick.noteOn, INPUT.browseClick.controlNumber],
        unshift: function() {
            this.inKey = "GoToItem";
        },
        shift: function() {
            this.inKey = "sort_focused_column";
        },
        input: function (channel, control, value, status, _group) {
            let originalInKey = this.inKey;
            if (originalInKey !== "GoToItem") {
                components.Button.prototype.input.call(this, channel, control, value, status, _group);
                return;
            }

            let focus = engine.getParameter("[Library]", 'focused_widget');
            if (focus === 3) {
                // Make sure the track is loaded in the matching deck and not on the other deck.
                this.inKey = "LoadSelectedTrack";
                this.group = `[Channel${midiMap.getGroupNumber()}]`
            } else {
                this.inKey = originalInKey;
                this.group = "[Library]";
            }
            components.Button.prototype.input.call(this, channel, control, value, status, _group);
        },
    });

    this.focusForward = new components.Button({
        midiIn: [INPUT.next.noteOn, INPUT.next.controlNumber],
        inKey: 'MoveFocusForward',
    });

    this.duplicate = new components.Button({
        midiIn: [[INPUT.duplicate.noteOn, INPUT.duplicate.controlNumber], [INPUT.duplicate.noteOff, INPUT.duplicate.controlNumber]],
        inKey: 'CloneFromDeck',
        group: `[Channel${midiMap.getGroupNumber()}]`,
        inValueScale: function (value) {
            if (value === 1) {
                return 2;
            }
           return 1
        },
    });

    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = "[Library]";
        }
    });
};
DnSc2000.Library.prototype = new components.ComponentContainer();


////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*         Components JS implementation: Deck containers            *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Constructor for the deck functionality.
 */
DnSc2000.Deck = function (midiMap) {
    components.Deck.call(this, midiMap.getGroupNumber());
    const INPUT = midiMap.input;
    const OUTPUT = midiMap.output;

    for (let i = 1; i <= 2; i++) {
        const fxMidiMap = DnSc2000.factory.getMidiMap('midiMapFX' + i, midiMap.instance);
        this["fxOn" + i] = new components.Button({
            midiIn: [[INPUT['fxOn' + i].noteOn, INPUT['fxOn' + i].controlNumber], [INPUT['fxOn' + i].noteOff, INPUT['fxOn' + i].controlNumber]],
            inKey: "group_[Channel" + midiMap.getGroupNumber() + "]_enable",
            outKey: "group_[Channel" + midiMap.getGroupNumber() + "]_enable",
            midiOut: [INPUT['fxOn' + i].controlChange, LED_ON],
            led: OUTPUT['fxOn' + i],
            outValueScale: DnSc2000.replacements.ledOutValueScale,
            type: components.Button.prototype.types.toggle,
            group: "[EffectRack1_EffectUnit" + fxMidiMap.getGroupNumber() + "]",
        });
    }

    this.syncButton = new components.SyncButton({
        midiIn: [[INPUT.sync.noteOn, INPUT.sync.controlNumber], [INPUT.sync.noteOff, INPUT.sync.controlNumber]],
        midiOut: [INPUT.sync.controlChange, LED_ON],
        led: OUTPUT.sync,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.keyLock = new components.Button({
        midiIn: [[INPUT.keyLock.noteOn, INPUT.keyLock.controlNumber], [INPUT.keyLock.noteOff, INPUT.keyLock.controlNumber]],
        midiOut: [INPUT.keyLock.controlChange, LED_ON],
        unshift: function() {
            this.inKey = 'keylock';
            this.outKey = 'keylock';
            this.connectMidiOut();
            this.trigger();
        },
        shift: function() {
            this.inKey = 'quantize';
            this.outKey = 'quantize';
            this.connectMidiOut();
            this.trigger();
        },
        led: OUTPUT.keyLock,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
        type: components.Button.prototype.types.toggle,
    });

    this.pitchBendDown = new components.Button({
        midiIn: [[INPUT.pitchBendDown.noteOn, INPUT.pitchBendDown.controlNumber], [INPUT.pitchBendDown.noteOff, INPUT.pitchBendDown.controlNumber]],
        unshift: function() {
            this.inKey = "rate_temp_down";
        },
        shift: function() {
            this.inKey = "rate_temp_down_small";
        }
    });
    this.pitchBendUp = new components.Button({
        midiIn: [[INPUT.pitchBendUp.noteOn, INPUT.pitchBendUp.controlNumber], [INPUT.pitchBendUp.noteOff, INPUT.pitchBendUp.controlNumber]],
        unshift: function() {
            this.inKey = "rate_temp_up";
        },
        shift: function() {
            this.inKey = "rate_temp_up_small";
        }
    });

    this.size = new components.Encoder({
        midiIn: [INPUT.filterTurn.controlChange, INPUT.filterTurn.controlNumber],
        input: function (channel, control, value) {
            if (value === ENCODER_RIGHT_TURN) {
                this.inSetParameter(this.inGetParameter() * 2);
            } else if (value === ENCODER_LEFT_TURN) {
                this.inSetParameter(this.inGetParameter() / 2);
            }
        },
        unshift: function() {
            this.inKey = "beatloop_size";
        },
        shift: function() {
            this.inKey = "beatjump_size";
        }
    });

    this.anchor = new components.Button({
        midiIn: [[INPUT.filterClick.noteOn, INPUT.filterClick.controlNumber], [INPUT.filterClick.noteOff, INPUT.filterClick.controlNumber]],
        unshift: function() {
            this.inKey = "loop_anchor";
            this.type = components.Button.prototype.types.toggle;
        },
        shift: function() {
            this.inKey = "beats_translate_curpos";
            this.type = components.Button.prototype.types.push;
        },

    });

    this.loopIn = new components.Button({
        midiIn: [[INPUT.loopIn.noteOn, INPUT.loopIn.controlNumber], [INPUT.loopIn.noteOff, INPUT.loopIn.controlNumber]],
        midiOut: [INPUT.loopIn.controlChange, LED_ON],
        unshift: function() {
            this.inKey = "loop_in";
        },
        shift: function() {
            this.inKey = "loop_in_goto";
        },
        led: OUTPUT.loopIn,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.loopOut = new components.Button({
        midiIn: [[INPUT.loopOut.noteOn, INPUT.loopOut.controlNumber], [INPUT.loopOut.noteOff, INPUT.loopOut.controlNumber]],
        midiOut: [INPUT.loopOut.controlChange, LED_ON],
        unshift: function() {
            this.inKey = "loop_out";
        },
        shift: function() {
            this.inKey = "loop_out_goto";
        },
        led: OUTPUT.loopOut,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.beatJumpBackward = new components.Button({
        midiIn: [[INPUT.minus.noteOn, INPUT.minus.controlNumber], [INPUT.minus.noteOff, INPUT.minus.controlNumber]],
        inKey: "beatjump_backward",
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.loopActivate = new components.Button({
        midiIn: [[INPUT.autoLoop.noteOn, INPUT.autoLoop.controlNumber], [INPUT.autoLoop.noteOff, INPUT.autoLoop.controlNumber]],
        midiOut: [INPUT.autoLoop.controlChange, LED_ON],
        outKey: "loop_enabled",
        unshift: function() {
            this.inKey = "beatloop_activate";
        },
        shift: function() {
            this.inKey = "reloop_toggle";
        },
        led: OUTPUT.autoLoop,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.beatJumpForward = new components.Button({
        midiIn: [[INPUT.plus.noteOn, INPUT.plus.controlNumber], [INPUT.plus.noteOff, INPUT.plus.controlNumber]],
        inKey: "beatjump_forward",
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    for (let i =1; i <= 8; i++) {
        this['hotCue' + i] = new components.HotcueButton({
            midiIn: [[INPUT['hotCue' + i].noteOn, INPUT['hotCue' + i].controlNumber], [INPUT['hotCue' + i].noteOff, INPUT['hotCue' + i].controlNumber]],
            midiOut: [INPUT['hotCue' + i].controlChange, LED_ON],
            number: i,
            led: OUTPUT['hotCue' + i],
            outValueScale: DnSc2000.replacements.ledOutValueScale,
        });
    }

    this.jogWheel = new components.JogWheelBasic({
        deck: midiMap.getGroupNumber(),
        wheelResolution: 2048,
        alpha: 1/8,
        group: "[Channel" + midiMap.getGroupNumber() + "]",
        midiIn: {'wheel': [INPUT.jogWheel.controlChange, INPUT.jogWheel.controlNumber], 'touch': [[INPUT.jogWheel.noteOn, INPUT.jogWheel.controlNumber], [INPUT.jogWheel.noteOff, INPUT.jogWheel.controlNumber]]},
        inValueScale: function (value) {
            let factor = 0.2;
            if (engine.isScratching(this.deck)) {
                factor = 1;
            }
            return (value - ENCODER_BALANCE) * factor;
        },
    });

    this.pitchFader = new components.Pot({
        midiIn: {'msb': [INPUT.pitch.pitchBend, INPUT.pitch.controlNumber], 'lsb': [INPUT.pitch.pitchBend, INPUT.pitch.controlNumber]},
        inKey: 'rate',
    });

    this.backward = new components.Button({
        midiIn: [[INPUT.backward.noteOn, INPUT.backward.controlNumber], [INPUT.backward.noteOff, INPUT.backward.controlNumber]],
        unshift: function() {
            this.inKey = 'back';
        },
        shift: function() {
            this.inKey = 'beat_distance'; // just a readout key to prevent action because the shift state is dedicated to hardware vinyl select.
        }
    });
    this.forward = new components.Button({
        midiIn: [[INPUT.forward.noteOn, INPUT.forward.controlNumber], [INPUT.forward.noteOff, INPUT.forward.controlNumber]],
        unshift: function() {
            this.inKey = 'fwd';
        },
        shift: function() {
            this.inKey = 'beat_distance'; // just a readout key to prevent action because the shift state is dedicated to hardware bend select.
        }
    });

    this.cueButton = new components.CueButton({
        midiIn: [[INPUT.cue.noteOn, INPUT.cue.controlNumber], [INPUT.cue.noteOff, INPUT.cue.controlNumber]],
        midiOut: [INPUT.cue.controlChange, LED_ON],
        led: OUTPUT.cue,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    this.playButton = new components.PlayButton({
        midiIn: [[INPUT.play.noteOn, INPUT.play.controlNumber], [INPUT.play.noteOff, INPUT.play.controlNumber]],
        midiOut: [INPUT.play.controlChange, LED_ON],
        led: OUTPUT.play,
        outValueScale: DnSc2000.replacements.ledOutValueScale,
    });

    // Connect all components of this deck to the same control group.
    this.reconnectComponents(function (component) {
        if (component.group === undefined) {
            component.group = this.currentDeck;
        }
    });
};
DnSc2000.Deck.prototype = new components.Deck([]);

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                  Components replacements                         *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

DnSc2000.replacements = {

    /**
     * Custom out value scale for buttons to light up leds.
     *
     * In contrast to other controllers the midiSendShortMsg works slightly different.
     * sendShortMsg(status, byte1, byte2)
     * - byte1 is the LED status value (on or off)
     * - byte2 is the number for the LED to light up
     * Therefore:
     * this.midiOut[0][1] is set to that on or of value.
     * this.led is the return value for this function
     */
    ledOutValueScale: function (value) {
        if (
            !('led' in this)
            || typeof this.midiOut !== 'object'
            || typeof this.midiOut[0] === 'undefined'
        ) {
            return components.Button.prototype.outValueScale.call(this, value);
        }
        if (value === 1) {
            this.midiOut[0][1] = LED_ON;
        } else {
            this.midiOut[0][1] = LED_OFF;
        }
        return this.led;
    },
}

////////////////////////////////////////////////////////////////////////
//*                                                                  *//
//*                      Custom components                           *//
//*                                                                  *//
////////////////////////////////////////////////////////////////////////

/**
 * Shift Button
 *
 * Observer Subject where every component or collection of components
 * (component container) can subscribe to. This observer subject
 * notifies its subscribers by calling the shift and unshift methods.
 *
 * At initialisation create an object e.g.
 * MyController.shiftButton = new DnSc2000.ShiftButton();
 *
 * Then register a separate component like a button or a
 * component container with multiple components, like a deck.
 * MyController.shiftButton.registerComponentContainer(MyController.Deck)
 *
 * @param options array
 * Midi components options array, see midi-components-0.0.js
 */
DnSc2000.ShiftButton = (function() {

    let componentCollection = [];
    function ShiftButton(options) {
        components.Button.call(this, options);

        this.registerComponent = function (component) {
            if (component instanceof components.Component || component instanceof components.ComponentContainer) {
                componentCollection.push(component);
            }
        };

        this.input = function (channel, control, value) {
            this.action = 'unshift';
            if (value === VALUE_ON) {
                this.action = 'shift';
            }
            notifySubscribers(this.action, componentCollection);
        };
    }

    function notifySubscribers(action, subscribers) {
        subscribers.forEach(function (component) {
            component[action]();
        });
    }

    ShiftButton.prototype = Object.create(components.Button.prototype);
    return ShiftButton;
}());
