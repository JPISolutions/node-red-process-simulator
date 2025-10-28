# Process Simulator - Functional Design Specification

**Version:** 2.0  
**Date:** October 28, 2025  
**Status:** Draft  
**Deployment Method:** Node-RED Custom Nodes

## 1. System Overview

### 1.1 Purpose
A Node-RED based process simulator for testing PLC/RTU programs against simulated oil and gas fluid processes. Enables rapid program development and testing without physical equipment by providing custom nodes that model physical process components.

### 1.2 Target Users
- PLC programmers (junior to senior)
- Control system engineers
- Commissioning technicians
- Node-RED community users

### 1.3 Key Requirements
- Custom Node-RED nodes for process components
- Message-passing architecture for pressure/flow/level simulation
- Multi-phase fluid support (oil, water, gas)
- Integration with existing Modbus contrib nodes
- 1-10 Hz configurable update rates
- Simple installation via Node-RED palette manager
- Cross-platform (Windows, Linux, Docker)

### 1.4 Why Node-RED?

**Advantages:**
- **No custom UI needed** - Flow editor already built
- **Cross-platform** - Runs anywhere Node.js runs
- **Easy deployment** - npm package + palette manager installation
- **Native import/export** - Flows are JSON files
- **Docker ready** - Official Node-RED Docker images
- **Existing ecosystem** - Leverage Modbus nodes, dashboards, storage
- **Community distribution** - Share flows as templates
- **Focus on simulation logic** - Not UI framework

## 2. System Architecture

### 2.1 Node-RED Package Structure

```
node-red-contrib-process-simulator/
├── package.json
├── README.md
├── nodes/
│   ├── simulation-clock.js
│   ├── simulation-clock.html
│   ├── fluid-source.js
│   ├── fluid-source.html
│   ├── pipe.js
│   ├── pipe.html
│   ├── valve.js
│   ├── valve.html
│   ├── vessel.js
│   ├── vessel.html
│   ├── destination.js
│   ├── destination.html
│   ├── pressure-transmitter.js
│   ├── pressure-transmitter.html
│   ├── flow-transmitter.js
│   ├── flow-transmitter.html
│   ├── level-transmitter.js
│   ├── level-transmitter.html
│   └── control-valve.js
│   └── control-valve.html
├── lib/
│   ├── physics-engine.js (shared calculations)
│   └── message-schemas.js
└── examples/
    ├── simple-well.json
    ├── separator-station.json
    └── compressor-station.json
```

### 2.2 Message-Passing Architecture

```
┌──────────────────┐
│ Simulation Clock │ (1-10 Hz ticker)
└────────┬─────────┘
         │ tick msg
         ├─────────────────┐
         ▼                 ▼
   ┌──────────┐      ┌──────────┐
   │  Source  │      │  Source  │
   └────┬─────┘      └────┬─────┘
        │ state msg       │
        ▼                 ▼
   ┌─────────┐       ┌─────────┐
   │  Pipe   │       │  Pipe   │
   └────┬────┘       └────┬────┘
        │                 │
        ▼                 ▼
   ┌─────────┐       ┌─────────┐
   │  Valve  │◄──────┤ Control │ (from Modbus)
   └────┬────┘       │  Valve  │
        │            └─────────┘
        ▼
   ┌─────────┐
   │ Vessel  │
   └────┬────┘
        │
        ├─────────────────┬─────────────────┐
        ▼                 ▼                 ▼
   ┌────────┐       ┌────────┐       ┌────────┐
   │   PT   │       │   FT   │       │   LT   │
   └────┬───┘       └────┬───┘       └────┬───┘
        │                │                │
        └────────────────┴────────────────┘
                         ▼
                  ┌─────────────┐
                  │ Modbus Node │ (existing contrib)
                  └─────────────┘
```

### 2.3 Message Flow

**On Each Tick:**
1. Simulation Clock broadcasts tick message to all Source nodes
2. Each Source calculates available pressure/flow, sends state message downstream
3. Each Pipe receives upstream state, calculates pressure drop, forwards state
4. Valve receives upstream state + position command, applies restriction, forwards
5. Vessel accumulates fluid, calculates levels, sends state to multiple outlets
6. Destination provides backpressure info (included in return path if needed)
7. Sensor nodes tap into state messages, extract values, forward to Modbus nodes

**Message Payload Structure:**
```javascript
{
  "timestamp": 1698508800000,
  "pressure": {
    "value": 1500,
    "unit": "PSI"
  },
  "flow": {
    "oil": 100,      // bbl/d
    "water": 50,     // bbl/d
    "gas": 500,      // Mscf/d
    "unit": "bbl/d"
  },
  "temperature": {
    "value": 120,
    "unit": "F"
  },
  "backpressure": {  // from downstream
    "value": 100,
    "unit": "PSI"
  },
  "source_component": "fluid-source-001"
}
```

## 3. Node Specifications

### 3.1 Simulation Clock Node

**Purpose:** Ticker node that triggers simulation updates

**Configuration:**
- Update rate (Hz): 1-10
- Enable/disable

**Inputs:** None

**Outputs:** 
- Tick message (lightweight timestamp payload)

**Behavior:**
- Generates periodic tick messages at configured rate
- On deploy, starts timer
- Can be paused/resumed via control message

**Node Appearance:**
- Color: Light gray
- Icon: Clock
- Label: "Sim Clock [rate]Hz"

---

### 3.2 Physical Component Nodes

#### 3.2.1 Fluid Source Node

**Purpose:** Generates fluid with defined properties

**Configuration Panel:**
- Source name/tag
- Oil rate capacity (bbl/d)
- Water rate capacity (bbl/d)
- Gas rate capacity (Mscf/d)
- Maximum pressure (PSI)
- Temperature (°F)
- Source type: Constant pressure / Constant flow

**Inputs:**
1. Tick message (from Sim Clock)
2. Backpressure message (optional, from downstream via feedback)

**Outputs:**
1. State message with pressure, flow, temperature

**Behavior:**
- On tick, calculates available pressure and flow
- If constant pressure: provides set pressure, flow varies with backpressure
- If constant flow: provides set flow, pressure varies with restrictions
- Sends state message downstream

**Node Appearance:**
- Color: Green
- Icon: Droplet
- Label: Configurable tag name

---

#### 3.2.2 Pipe Node

**Purpose:** Fluid transport with flow resistance

**Configuration Panel:**
- Pipe name/tag
- Diameter (inches)
- Length (feet)
- Roughness coefficient (default 0.0018)
- Max pressure rating (PSI)

**Inputs:**
1. Upstream state message

**Outputs:**
1. Downstream state message (with updated pressure)

**Behavior:**
- Receives upstream pressure and flow
- Calculates pressure drop based on flow and pipe properties
- Simplified Darcy-Weisbach: ΔP = f(Q, D, L, ε)
- Output pressure = input pressure - ΔP
- Forwards flow rates unchanged
- If pressure exceeds rating, can optionally flag alarm

**Node Appearance:**
- Color: Blue
- Icon: Horizontal line
- Label: Configurable tag name

---

#### 3.2.3 Valve Node

**Purpose:** Flow restriction element with controllable position

**Configuration Panel:**
- Valve name/tag
- Size (inches)
- Cv coefficient (flow capacity)
- Valve type: On/Off or Control
- Initial position (0-100%)

**Inputs:**
1. Upstream state message
2. Position command (0-100%) - can be from Modbus or other source

**Outputs:**
1. Downstream state message (with restriction applied)

**Behavior:**
- Receives upstream pressure/flow and position command
- Calculates flow restriction: Q_actual = Q_potential × (Position/100) × Cv_factor
- Calculates pressure drop: ΔP = f(Q, Cv, Position)
- If position = 0 (closed): flow = 0, full pressure upstream
- If position = 100 (open): minimal restriction
- Output pressure = input pressure - ΔP
- Output flow = restricted flow

**Node Appearance:**
- Color: Orange
- Icon: Valve symbol
- Label: Configurable tag name
- Status: Shows current position (0-100%)

---

#### 3.2.4 Vessel Node

**Purpose:** Phase separation and fluid storage (separator/tank)

**Configuration Panel:**
- Vessel name/tag
- Volume (barrels)
- Height (feet)
- Diameter (feet) - calculated from volume/height
- Operating pressure (PSI)
- Separation efficiency (0-100%)
- Initial levels (oil %, water %, gas %)

**Inputs:**
1. Inlet state message(s) - can accept multiple inputs
2. Outlet valve positions (for each phase)

**Outputs:**
1. Gas outlet state message
2. Oil outlet state message
3. Water outlet state message

**Behavior:**
- Receives inlet flow(s)
- Separates into gas, oil, water based on efficiency
- Accumulates liquid volume, updates levels
- Level calculation: ΔLevel = (Flow_in - Flow_out) / Area × Δt
- Gas pressure calculated from gas space and liquid level
- Each outlet flow controlled by downstream valve positions
- Outputs state for each phase

**Internal State:**
- Oil level (%)
- Water level (%)
- Gas pressure (PSI)
- Total liquid volume (bbl)

**Node Appearance:**
- Color: Purple
- Icon: Tank/vessel
- Label: Configurable tag name
- Status: Shows levels (Oil/Water/Gas)

---

#### 3.2.5 Destination Node

**Purpose:** Fluid sink with backpressure

**Configuration Panel:**
- Destination name/tag
- Backpressure (PSI)
- Maximum capacity (bbl/d or Mscf/d)
- Type: Pipeline / Flare / Sales / Storage

**Inputs:**
1. Upstream state message

**Outputs:**
1. Acceptance confirmation (optional)
2. Backpressure message (can be routed back to sources)

**Behavior:**
- Accepts fluid at configured backpressure
- If flow exceeds capacity, limits flow (acts as restriction)
- Provides backpressure value for upstream calculations
- Acts as sink (fluid disappears)

**Node Appearance:**
- Color: Red
- Icon: Target/endpoint
- Label: Configurable tag name

---

### 3.3 Instrumentation Nodes

#### 3.3.1 Pressure Transmitter (PT) Node

**Purpose:** Extract pressure reading from state message

**Configuration Panel:**
- Tag name (e.g., "PT-101")
- Description
- Measurement range (min/max PSI)
- Output scaling (e.g., 4-20mA equivalent as 0-100%)
- Tap point: Upstream or Downstream of attached component

**Inputs:**
1. State message from any physical component

**Outputs:**
1. Pressure value message (formatted for Modbus node)

**Behavior:**
- Extracts pressure from state message
- Scales to configured output range
- Formats for Modbus node consumption
- Optional: Apply sensor failure modes (stuck, out of range)

**Output Message Format:**
```javascript
{
  "tag": "PT-101",
  "value": 1500,     // raw PSI
  "scaled": 75,      // scaled to 0-100%
  "unit": "PSI",
  "timestamp": 1698508800000
}
```

**Node Appearance:**
- Color: Light blue
- Icon: Gauge
- Label: Tag name
- Status: Shows current value

---

#### 3.3.2 Flow Transmitter (FT) Node

**Purpose:** Extract flow rate from state message

**Configuration Panel:**
- Tag name (e.g., "FT-201")
- Description
- Phase: Oil / Water / Gas / Total
- Measurement range (min/max)
- Output scaling
- Flow unit: bbl/d or Mscf/d

**Inputs:**
1. State message from any physical component

**Outputs:**
1. Flow value message (formatted for Modbus node)

**Behavior:**
- Extracts flow rate for selected phase
- Scales to configured output range
- Formats for Modbus node consumption

**Node Appearance:**
- Color: Cyan
- Icon: Flow arrow
- Label: Tag name
- Status: Shows current value

---

#### 3.3.3 Level Transmitter (LT) Node

**Purpose:** Extract level reading from vessel

**Configuration Panel:**
- Tag name (e.g., "LT-301")
- Description
- Phase: Oil / Water / Gas (gas = pressure)
- Measurement range (0-100% or feet)
- Output scaling

**Inputs:**
1. State message from Vessel node

**Outputs:**
1. Level value message (formatted for Modbus node)

**Behavior:**
- Extracts level for selected phase
- Scales to configured output range
- Formats for Modbus node consumption

**Node Appearance:**
- Color: Green-blue
- Icon: Level indicator
- Label: Tag name
- Status: Shows current value

---

#### 3.3.4 Control Valve Actuator Node

**Purpose:** Receive position command from Modbus and control valve

**Configuration Panel:**
- Tag name (e.g., "FV-201")
- Description
- Input scaling (Modbus value to 0-100% position)
- Rate of change limit (% per second) - simulates valve speed

**Inputs:**
1. Position command from Modbus node (or manual input)

**Outputs:**
1. Position value to Valve node (0-100%)

**Behavior:**
- Receives position command
- Scales from Modbus format to 0-100%
- Applies rate limit to simulate valve travel time
- Sends position to Valve node

**Node Appearance:**
- Color: Orange
- Icon: Control knob
- Label: Tag name
- Status: Shows current position command

---

## 4. Physics Engine (Shared Library)

### 4.1 Purpose

Shared JavaScript library used by physical component nodes for calculations.

**Location:** `/lib/physics-engine.js`

### 4.2 Functions

#### Pressure Drop in Pipe
```javascript
function calculatePipePressureDrop(flow, diameter, length, roughness) {
  // Simplified Darcy-Weisbach
  // Returns pressure drop in PSI
}
```

#### Valve Flow Restriction
```javascript
function calculateValveFlow(upstreamPressure, downstreamPressure, cv, position) {
  // Q = Cv × Position × sqrt(ΔP / SG)
  // Returns flow rate in bbl/d or Mscf/d
}
```

#### Vessel Level Change
```javascript
function calculateLevelChange(flowIn, flowOut, vesselArea, timeStep) {
  // Level_change = (Flow_in - Flow_out) / Area × dt
  // Returns level change in feet or %
}
```

#### Vessel Pressure
```javascript
function calculateVesselPressure(gasVolume, liquidHeight, operatingPressure) {
  // P = P_gas + (ρ × g × h)
  // Returns pressure at bottom of vessel
}
```

### 4.3 Time Step Management

- Each node calculates based on time since last message
- Time step derived from Simulation Clock rate
- 10 Hz = 100ms time step
- 1 Hz = 1000ms time step

## 5. Modbus Integration

### 5.1 Use Existing Contrib Nodes

**Package:** `node-red-contrib-modbus`

**Strategy:**
- Sensor nodes (PT, FT, LT) output to Modbus Flex Write or Modbus Write nodes
- Actuator nodes (Control Valve) read from Modbus Read or Modbus Flex Getter nodes
- Users configure Modbus server within Node-RED using contrib nodes
- Our nodes don't implement Modbus protocol directly

### 5.2 Message Format for Modbus Nodes

**From Sensor to Modbus Write:**
```javascript
{
  "payload": {
    "value": 1500,           // raw value
    "fc": 4,                 // function code (Input Register)
    "unitid": 1,
    "address": 40001,
    "quantity": 1
  },
  "tag": "PT-101"
}
```

**From Modbus Read to Actuator:**
```javascript
{
  "payload": 75,             // scaled 0-100
  "tag": "FV-201"
}
```

### 5.3 Register Map Documentation

**Export Flow:**
- Provide example flow with documentation node
- CSV export function to generate register map from configured tags
- Users can create documentation of all I/O points

## 6. Node-RED Flow Patterns

### 6.1 Basic Flow Example

```
[Sim Clock 10Hz] → [Source] → [Pipe] → [Valve] ← [Control Valve] ← [Modbus Read]
                                           ↓
                                      [Destination]
                                           ↓
                                         [PT] → [Modbus Write]
```

### 6.2 Separator Station Flow

```
[Sim Clock] → [Source] → [Pipe] → [Valve] → [Vessel]
                                                ├→ [Gas Out] → [FT] → [Modbus]
                                                ├→ [Oil Out] → [FT] → [Modbus]
                                                └→ [Water Out] → [FT] → [Modbus]
              [LT (Oil)] ← [Vessel]
              [LT (Water)] ← [Vessel]
              [PT] ← [Vessel]
```

### 6.3 Multi-Well Pad Flow

```
[Sim Clock] ─┬→ [Source Well-1] → [Pipe] ─┐
             ├→ [Source Well-2] → [Pipe] ─┼→ [Vessel] → [Outlets]
             └→ [Source Well-3] → [Pipe] ─┘
```

## 7. Configuration & Settings

### 7.1 Global Configuration Node

**Optional:** Shared simulation settings node

**Configuration:**
- Default time step
- Global enable/disable
- Simulation speed multiplier (1x, 2x, 10x for testing)
- Physics calculation precision

**Usage:**
- Referenced by all component nodes
- Provides consistent simulation parameters

### 7.2 Node Configuration UI

Each node has edit panel with:
- **Name tab:** Tag name, description
- **Properties tab:** Component-specific parameters
- **Advanced tab:** Calculation settings, failure modes

## 8. Dashboard Integration

### 8.1 Node-RED Dashboard

Use `node-red-dashboard` for runtime monitoring:
- Gauges for pressure, flow, level readings
- Line charts for trends
- Control sliders for manual valve positions (testing)
- Status indicators

### 8.2 Example Dashboard Flow

```
[PT-101] → [Dashboard Gauge: Wellhead Pressure]
[FT-201] → [Dashboard Chart: Flow Rate History]
[LT-301] → [Dashboard Gauge: Separator Level]
```

## 9. Development Phases

### Phase 1: Core Nodes (MVP)

**Nodes to Develop:**
- Simulation Clock
- Fluid Source
- Pipe
- Valve
- Destination
- Pressure Transmitter (PT)
- Flow Transmitter (FT)
- Control Valve Actuator

**Deliverables:**
- npm package: `node-red-contrib-process-simulator`
- Basic physics library
- 2-3 example flows
- README with installation and quick start

**Success Criteria:**
- Install via palette manager
- Build simple well → pipe → valve → destination flow
- Connect to Modbus nodes
- PLC reads pressures, controls valve
- Pressure builds when closed, flows when open

**Estimated Effort:** 3-4 weeks

---

### Phase 2: Vessels & Multi-Phase

**New Nodes:**
- Vessel (separator)
- Level Transmitter (LT)
- Temperature Transmitter (TT)
- Additional actuator types

**Enhanced Physics:**
- Multi-phase separation
- Level accumulation and drainage
- Improved pressure calculations
- Backpressure handling

**Example Flows:**
- 3-phase separator station
- Multi-well pad with manifold

**Estimated Effort:** 2-3 weeks

---

### Phase 3: Advanced Features

**New Nodes:**
- Pump with VFD control
- Pressure Relief Valve
- Compressor (simplified)
- Heat Exchanger

**Features:**
- Node status indicators (color-coded pressure/flow)
- Failure mode injection (sensor stuck, valve jammed)
- Performance optimization for large flows
- Enhanced documentation and examples

**Community:**
- Publish to Node-RED library
- Share example flows on flows.nodered.org
- Create tutorial videos

**Estimated Effort:** 3-4 weeks

---

### Phase 4: Extended Capabilities

**Advanced Nodes:**
- Glycol dehydration unit
- Metering station
- Pipeline with multiple taps
- Custom user-defined components

**Integration:**
- OPC UA node compatibility
- Data logging to database nodes
- Alarm management nodes
- Batch testing framework (automated test flows)

**Estimated Effort:** Ongoing community development

## 10. Technical Implementation

### 10.1 Technology Stack

**Required:**
- Node.js (v14+)
- Node-RED (v2.0+)

**Dependencies:**
- None for core nodes (keep it lightweight)
- Optional: `mathjs` for advanced calculations

**Development Tools:**
- ESLint for code quality
- Mocha/Chai for unit tests
- node-red-node-test-helper for integration tests

### 10.2 Node.js Module Structure

**Each node consists of:**
1. **HTML file** - Configuration UI, help text, icon
2. **JS file** - Node runtime logic

**Example: fluid-source.js**
```javascript
module.exports = function(RED) {
    function FluidSourceNode(config) {
        RED.nodes.createNode(this, config);
        var node = this;
        
        // Store configuration
        node.oilRate = parseFloat(config.oilRate) || 0;
        node.waterRate = parseFloat(config.waterRate) || 0;
        node.gasRate = parseFloat(config.gasRate) || 0;
        node.maxPressure = parseFloat(config.maxPressure) || 1000;
        node.temperature = parseFloat(config.temperature) || 70;
        
        // Handle incoming tick messages
        node.on('input', function(msg) {
            if (msg.topic === 'tick') {
                // Calculate state
                var state = {
                    timestamp: Date.now(),
                    pressure: { value: node.maxPressure, unit: 'PSI' },
                    flow: {
                        oil: node.oilRate,
                        water: node.waterRate,
                        gas: node.gasRate,
                        unit: 'bbl/d'
                    },
                    temperature: { value: node.temperature, unit: 'F' },
                    source_component: node.id
                };
                
                // Send state downstream
                node.send({ payload: state });
                
                // Update node status
                node.status({
                    fill: 'green',
                    shape: 'dot',
                    text: `${node.maxPressure} PSI`
                });
            }
        });
        
        node.on('close', function() {
            // Cleanup
        });
    }
    
    RED.nodes.registerType('fluid-source', FluidSourceNode);
};
```

### 10.3 Physics Library

**File:** `/lib/physics-engine.js`

Export calculation functions for use by nodes:
```javascript
module.exports = {
    calculatePipePressureDrop: function(flow, diameter, length, roughness) {
        // Implementation
    },
    calculateValveFlow: function(upstreamP, downstreamP, cv, position) {
        // Implementation
    },
    // ... other functions
};
```

Nodes import and use:
```javascript
const physics = require('../lib/physics-engine.js');
```

### 10.4 Message Schema

**File:** `/lib/message-schemas.js`

Define standard message structures for validation:
```javascript
const stateMessageSchema = {
    timestamp: 'number',
    pressure: { value: 'number', unit: 'string' },
    flow: { oil: 'number', water: 'number', gas: 'number', unit: 'string' },
    temperature: { value: 'number', unit: 'string' },
    backpressure: { value: 'number', unit: 'string' },
    source_component: 'string'
};
```

## 11. Testing Strategy

### 11.1 Unit Tests

Test physics calculations in isolation:
```javascript
const physics = require('../lib/physics-engine.js');
const assert = require('assert');

describe('Physics Engine', function() {
    it('should calculate pipe pressure drop', function() {
        const drop = physics.calculatePipePressureDrop(100, 4, 1000, 0.0018);
        assert(drop > 0 && drop < 100);
    });
});
```

### 11.2 Node Tests

Use `node-red-node-test-helper`:
```javascript
const helper = require('node-red-node-test-helper');
const sourceNode = require('../nodes/fluid-source.js');

describe('Fluid Source Node', function() {
    afterEach(function() {
        helper.unload();
    });
    
    it('should output state on tick', function(done) {
        const flow = [
            { id: 'n1', type: 'fluid-source', oilRate: 100, wires: [['n2']] },
            { id: 'n2', type: 'helper' }
        ];
        helper.load(sourceNode, flow, function() {
            const n2 = helper.getNode('n2');
            const n1 = helper.getNode('n1');
            
            n2.on('input', function(msg) {
                assert(msg.payload.pressure.value === 1000);
                done();
            });
            
            n1.receive({ topic: 'tick' });
        });
    });
});
```

### 11.3 Integration Tests

Test complete flows:
- Load example flow JSON
- Inject tick messages
- Verify output values
- Check Modbus message format

### 11.4 Performance Tests

- 50+ nodes in single flow
- 10 Hz update rate sustained
- Memory usage stability
- Node-RED editor responsiveness

## 12. Installation & Distribution

### 12.1 npm Package

**package.json:**
```json
{
  "name": "node-red-contrib-process-simulator",
  "version": "1.0.0",
  "description": "Process simulator nodes for oil and gas testing",
  "keywords": [
    "node-red",
    "process",
    "simulator",
    "oil and gas",
    "plc",
    "modbus",
    "scada"
  ],
  "node-red": {
    "nodes": {
      "simulation-clock": "nodes/simulation-clock.js",
      "fluid-source": "nodes/fluid-source.js",
      "pipe": "nodes/pipe.js",
      "valve": "nodes/valve.js",
      "vessel": "nodes/vessel.js",
      "destination": "nodes/destination.js",
      "pressure-transmitter": "nodes/pressure-transmitter.js",
      "flow-transmitter": "nodes/flow-transmitter.js",
      "level-transmitter": "nodes/level-transmitter.js",
      "control-valve": "nodes/control-valve.js"
    }
  },
  "repository": {
    "type": "git",
    "url": "https://github.com/your-org/node-red-contrib-process-simulator"
  },
  "license": "Apache-2.0"
}
```

### 12.2 Installation Methods

**Via Palette Manager:**
1. Open Node-RED
2. Menu → Manage Palette → Install
3. Search "process-simulator"
4. Click Install

**Via npm:**
```bash
cd ~/.node-red
npm install node-red-contrib-process-simulator
```

**Via Docker:**
```dockerfile
FROM nodered/node-red:latest
RUN npm install node-red-contrib-process-simulator
```

### 12.3 Documentation

**README.md sections:**
- Quick start guide
- Node reference
- Example flows
- Modbus setup instructions
- Troubleshooting
- Contributing guidelines

**In-node help:**
- Each node's HTML file includes `<help>` section
- Visible in Node-RED info panel
- Explains configuration and usage

## 13. Example Flows

### 13.1 Simple Well Test

**File:** `/examples/simple-well.json`

```json
{
  "flows": [
    {
      "id": "sim-clock-1",
      "type": "simulation-clock",
      "rate": 10,
      "wires": [["source-1"]]
    },
    {
      "id": "source-1",
      "type": "fluid-source",
      "name": "Well-1",
      "oilRate": 100,
      "waterRate": 50,
      "gasRate": 500,
      "maxPressure": 1500,
      "wires": [["pipe-1"]]
    },
    {
      "id": "pipe-1",
      "type": "pipe",
      "diameter": 4,
      "length": 1000,
      "wires": [["valve-1", "pt-1"]]
    },
    {
      "id": "valve-1",
      "type": "valve",
      "cv": 50,
      "wires": [["dest-1"]]
    },
    {
      "id": "dest-1",
      "type": "destination",
      "backpressure": 100
    },
    {
      "id": "pt-1",
      "type": "pressure-transmitter",
      "name": "PT-101",
      "wires": [["modbus-write-1"]]
    }
  ]
}
```

### 13.2 Separator Station

**File:** `/examples/separator-station.json`

Includes multi-well sources, 3-phase vessel, multiple sensors, control valves.

### 13.3 PLC Integration Test

**File:** `/examples/plc-integration.json`

Complete flow with Modbus server, read/write nodes, control loops.

## 14. Community & Support

### 14.1 Publication

**Node-RED Library:**
- Submit to flows.nodered.org
- Include example flows
- Tag appropriately (industrial, simulation, oil-gas)

**GitHub:**
- Open source repository
- Issue tracking
- Community contributions

### 14.2 Documentation

**GitHub Wiki:**
- Detailed physics explanations
- Advanced configuration examples
- FAQ and troubleshooting

**Video Tutorials:**
- Installation walkthrough
- Building first model
- PLC integration setup

### 14.3 Support Channels

- GitHub Issues for bugs
- Node-RED forum for questions
- Discord/Slack for community discussion

## 15. Future Enhancements

### 15.1 Advanced Physics

- Real fluid property calculations (PVT data)
- Multiphase flow regimes
- Heat transfer modeling
- Chemical reactions

### 15.2 Additional Protocols

- OPC UA integration nodes
- DNP3 support
- MQTT for IoT devices

### 15.3 Cloud & Collaboration

- Shared flow library
- Cloud-hosted instances
- Real-time collaboration on flows

### 15.4 AI/ML Integration

- Parameter tuning with historical data
- Anomaly detection in test results
- Auto-generation of test scenarios

## Appendix A: Node-RED Resources

**Official Documentation:**
- Creating Nodes: https://nodered.org/docs/creating-nodes/
- Node Testing: https://github.com/node-red/node-red-node-test-helper

**Example Node Packages:**
- node-red-contrib-modbus
- node-red-dashboard
- node-red-node-pi-gpio

**Community:**
- Forum: https://discourse.nodered.org/
- Flows Library: https://flows.nodered.org/
- GitHub: https://github.com/node-red

## Appendix B: Glossary

- **Node-RED:** Flow-based programming tool for IoT and automation
- **Flow:** Visual program made of connected nodes
- **Palette:** Collection of available nodes
- **Message:** Data passed between nodes (msg object)
- **Context:** Persistent storage within Node-RED (flow/global)
- **PLC:** Programmable Logic Controller
- **Modbus:** Industrial communication protocol
- **PT/FT/LT:** Pressure/Flow/Level Transmitter
- **Cv:** Valve flow coefficient
- **bbl/d:** Barrels per day
- **Mscf/d:** Thousand standard cubic feet per day

## Appendix C: Quick Start Guide

### Installation (5 minutes)

1. **Install Node-RED** (if not already installed):
   ```bash
   npm install -g node-red
   ```

2. **Start Node-RED**:
   ```bash
   node-red
   ```

3. **Open browser**: http://localhost:1880

4. **Install simulator nodes**:
   - Menu → Manage Palette → Install
   - Search "process-simulator"
   - Click Install

### First Flow (10 minutes)

1. **Drag nodes onto canvas**:
   - Simulation Clock
   - Fluid Source
   - Pipe
   - Valve
   - Destination

2. **Connect nodes**: Click output → drag → click input

3. **Configure each node**: Double-click to edit properties

4. **Deploy**: Click Deploy button

5. **Monitor**: Watch node status indicators update

### Connect to PLC (15 minutes)

1. **Install Modbus nodes**: node-red-contrib-modbus

2. **Add Modbus server**: Configure Modbus TCP server

3. **Add sensors**: PT/FT nodes between components and Modbus write

4. **Add actuators**: Modbus read to Control Valve node to Valve

5. **Test**: Connect PLC, read/write registers

---

**End of Functional Specification**
