# Codebase Reference - Node-RED Process Simulator

Technical documentation for developers working on the process simulator package.

## Project Overview

**Purpose**: Node-RED custom nodes for simulating oil & gas process systems  
**Language**: JavaScript (Node.js)  
**Framework**: Node-RED node development API  
**Architecture**: Message-passing between independent node instances  
**Version**: 0.1.0 (MVP)

## Architecture

### Message Flow Pattern

```
Simulation Clock (Timer)
    ↓ tick message {topic: "tick", payload: {timestamp, rate}}
Fluid Source (Generator)
    ↓ state message {topic: "state", payload: {pressure, flowRate, temperature, ...}}
Destination (Sink)
    ↓ acceptance message {topic: "acceptance", payload: {accepted, backpressure, totalVolume, ...}}
```

### Node-RED Integration

Each node consists of two files:
1. **`.js` file**: Runtime logic (Node.js module)
2. **`.html` file**: Configuration UI and help text (browser-side)

Node-RED loads these via `package.json` configuration:
```json
"node-red": {
  "nodes": {
    "node-name": "nodes/node-name.js"
  }
}
```

## File Structure

```
node-red-contrib-process-simulator/
├── package.json              # npm package config + Node-RED node registration
├── README.md                 # User documentation
├── FUNCTIONAL_SPEC.md        # Detailed design specification
├── CODEBASE_REFERENCE.md     # This file - technical reference
├── nodes/                    # Node implementations
│   ├── simulation-clock.js   # Clock runtime logic
│   ├── simulation-clock.html # Clock UI + help
│   ├── fluid-source.js       # Source runtime logic
│   ├── fluid-source.html     # Source UI + help
│   ├── destination.js        # Destination runtime logic
│   └── destination.html      # Destination UI + help
├── lib/                      # Shared libraries (future)
│   └── physics-engine.js     # Physics calculations (planned)
├── examples/                 # Example flows
│   └── simple-well.json      # Basic Clock→Source→Destination
└── test/                     # Unit tests (future)
```

## Node Implementations

### 1. Simulation Clock (`simulation-clock.js`)

**Purpose**: Generate periodic tick messages to drive simulation

**Key Components**:
- `setInterval()` timer for periodic execution
- Configurable rate (1-10 Hz)
- Start/stop control via input messages
- Status indicator updates

**Configuration**:
```javascript
{
  rate: 1,           // Hz (1-10)
  enabled: true      // Auto-start on deploy
}
```

**Output Message**:
```javascript
{
  topic: "tick",
  payload: {
    timestamp: Date.now(),
    rate: node.rate
  }
}
```

**Control Input**:
```javascript
{
  topic: "control",
  payload: "start" | "stop" | "toggle"
}
```

**Implementation Notes**:
- Timer stored in `node.timer` for cleanup
- Interval calculated as `1000 / rate` milliseconds
- `clearInterval()` called on node close
- Status shows "Running X Hz" or "Stopped"

---

### 2. Fluid Source (`fluid-source.js`)

**Purpose**: Generate fluid with defined properties

**Key Components**:
- Receives tick messages
- Outputs state messages with fluid properties
- Constant pressure mode (simplified)
- Status shows current pressure and flow

**Configuration**:
```javascript
{
  tag: "Well-1",           // Unique identifier
  flowRate: 100,           // bbl/d
  pressure: 1500,          // PSI
  temperature: 120         // °F
}
```

**Input Message** (from Clock):
```javascript
{
  topic: "tick",
  payload: {
    timestamp: number,
    rate: number
  }
}
```

**Output Message**:
```javascript
{
  topic: "state",
  payload: {
    timestamp: number,
    pressure: number,        // PSI
    flowRate: number,        // bbl/d
    temperature: number,     // °F
    sourceId: string,        // Node ID
    sourceTag: string        // Configured tag
  }
}
```

**Implementation Notes**:
- Only processes messages with `topic === "tick"`
- Configuration stored in node properties
- Uses `parseFloat()` for numeric config values
- Status updates on each tick
- Initial status: "Waiting for tick"

---

### 3. Destination (`destination.js`)

**Purpose**: Accept fluid and track total volume

**Key Components**:
- Receives state messages
- Calculates accumulated volume over time
- Outputs acceptance confirmation
- Status shows current flow and pressure

**Configuration**:
```javascript
{
  tag: "Pipeline-1",       // Unique identifier
  backpressure: 100,       // PSI
  type: "pipeline"         // pipeline|flare|sales|storage
}
```

**Input Message** (from Source or other components):
```javascript
{
  topic: "state",
  payload: {
    timestamp: number,
    pressure: number,
    flowRate: number,
    temperature: number,
    sourceId: string,
    sourceTag: string
  }
}
```

**Output Message**:
```javascript
{
  topic: "acceptance",
  payload: {
    accepted: true,
    backpressure: number,
    totalVolume: number,     // Accumulated barrels
    destinationTag: string
  }
}
```

**Volume Calculation**:
```javascript
// Time delta in seconds
timeDelta = (currentTimestamp - lastTimestamp) / 1000

// Volume delta in barrels
// flowRate is bbl/d, so divide by 86400 (seconds per day)
volumeDelta = (flowRate / 86400) * timeDelta

// Accumulate
totalVolume += volumeDelta
```

**Implementation Notes**:
- Tracks `lastTimestamp` for delta calculations
- `totalVolume` accumulates over node lifetime
- Only processes messages with `topic === "state"`
- Status shows "Receiving: X bbl/d @ Y PSI"
- Initial status: "Waiting for fluid"

## HTML Configuration Files

### Structure

Each `.html` file contains three `<script>` sections:

1. **Node Registration** (`type="text/javascript"`):
```javascript
RED.nodes.registerType('node-name', {
  category: 'process simulator',
  color: '#HEXCOLOR',
  defaults: { /* config properties */ },
  inputs: 1,
  outputs: 1,
  icon: "icon.svg",
  label: function() { /* display name */ }
});
```

2. **Configuration Form** (`data-template-name="node-name"`):
```html
<div class="form-row">
  <label for="node-input-property">Label</label>
  <input type="text" id="node-input-property">
</div>
```

3. **Help Text** (`data-help-name="node-name"`):
```html
<p>Description</p>
<h3>Configuration</h3>
<dl class="message-properties">...</dl>
```

### Color Scheme

- **Simulation Clock**: `#D3D3D3` (light gray) - neutral timer
- **Fluid Source**: `#90EE90` (light green) - generation/input
- **Destination**: `#FFB6C1` (light pink) - consumption/output

Future nodes:
- **Pipe**: Blue - transport
- **Valve**: Orange - control
- **Vessel**: Purple - storage/separation
- **Instruments**: Cyan/light blue - measurement

## Message Topics

Standard topics used throughout the system:

| Topic | Direction | Purpose |
|-------|-----------|---------|
| `tick` | Clock → Components | Trigger simulation update |
| `state` | Component → Component | Fluid state information |
| `acceptance` | Destination → Monitor | Confirmation of receipt |
| `control` | User → Clock | Start/stop simulation |

## Development Patterns

### Node Template

```javascript
module.exports = function(RED) {
    function NodeName(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.property = config.property || defaultValue;
        
        // Handle input messages
        node.on('input', function(msg) {
            // Process message
            // Send output
            node.send(outputMsg);
            
            // Update status
            node.status({
                fill: 'green',
                shape: 'dot',
                text: 'Status text'
            });
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: 'Initial state'
        });
        
        // Cleanup on close
        node.on('close', function() {
            // Clear timers, close connections, etc.
            node.status({});
        });
    }
    
    RED.nodes.registerType('node-name', NodeName);
};
```

### Status Indicators

```javascript
node.status({
  fill: 'green' | 'red' | 'yellow' | 'blue' | 'grey',
  shape: 'dot' | 'ring',
  text: 'Display text'
});
```

**Conventions**:
- Green dot: Active/running
- Grey ring: Waiting/idle
- Red dot: Error
- Yellow dot: Warning
- Blue dot: Info

## Testing Strategy

### Manual Testing (Current)

1. Install package in Node-RED
2. Import example flow
3. Deploy and verify:
   - Node status indicators
   - Debug output messages
   - Message flow timing

### Automated Testing (Planned)

```javascript
// Using node-red-node-test-helper
const helper = require('node-red-node-test-helper');
const nodeUnderTest = require('../nodes/node-name.js');

describe('Node Name', function() {
    afterEach(function() {
        helper.unload();
    });
    
    it('should process input correctly', function(done) {
        const flow = [/* test flow */];
        helper.load(nodeUnderTest, flow, function() {
            // Test assertions
            done();
        });
    });
});
```

## Future Enhancements

### Phase 2: Additional Nodes

**Pipe Node**:
- Pressure drop calculation: `ΔP = f(Q, D, L, ε)`
- Darcy-Weisbach equation (simplified)
- Input: upstream state → Output: downstream state with reduced pressure

**Valve Node**:
- Position control (0-100%)
- Flow restriction: `Q_actual = Q_potential × (Position/100) × Cv`
- Input: upstream state + position command → Output: restricted flow

**Vessel Node**:
- Multi-phase separation
- Level accumulation: `ΔLevel = (Flow_in - Flow_out) / Area × Δt`
- Multiple outputs (gas, oil, water)

### Phase 3: Physics Library

Create `lib/physics-engine.js`:
```javascript
module.exports = {
    calculatePipePressureDrop(flow, diameter, length, roughness) {
        // Darcy-Weisbach implementation
    },
    
    calculateValveFlow(upstreamP, downstreamP, cv, position) {
        // Valve flow equation
    },
    
    calculateLevelChange(flowIn, flowOut, area, timeStep) {
        // Level accumulation
    }
};
```

### Phase 4: Instrumentation

**Transmitter Nodes** (PT, FT, LT):
- Extract values from state messages
- Scale to engineering units
- Format for Modbus/OPC-UA output

**Control Valve Actuator**:
- Receive position commands from PLC
- Apply rate limiting (valve travel time)
- Send position to Valve node

## Dependencies

**Runtime**:
- Node.js ≥14.0.0
- Node-RED ≥2.0.0

**Development**:
- eslint: Code quality
- mocha: Test framework
- chai: Assertions

**Optional Integration**:
- node-red-contrib-modbus: PLC communication
- node-red-contrib-opcua: OPC-UA protocol
- node-red-dashboard: Visualization

## Performance Considerations

### Current Implementation

- **Update Rate**: 1-10 Hz (configurable)
- **Node Count**: Tested with 3 nodes (MVP)
- **Memory**: Minimal - no large data structures
- **CPU**: Low - simple calculations

### Scaling Limits

- **Single Flow**: 50+ nodes should work fine
- **Multiple Flows**: Limited by Node-RED, not package
- **High Frequency**: 10 Hz is practical limit for JavaScript timers

### Optimization Strategies (Future)

1. **Batch Processing**: Process multiple ticks in single event loop cycle
2. **Lazy Evaluation**: Only calculate when values change
3. **Caching**: Store repeated calculations
4. **Web Workers**: Offload heavy physics to separate thread

## Debugging

### Enable Node-RED Debug Logging

```bash
node-red -v
```

### Add Debug Nodes

Connect debug nodes to outputs to inspect messages:
```javascript
[Node] → [Debug: msg.payload]
```

### Console Logging in Nodes

```javascript
node.log("Info message");
node.warn("Warning message");
node.error("Error message");
```

### Common Issues

1. **Nodes not appearing**: Check `package.json` registration
2. **Status not updating**: Verify `node.status()` calls
3. **Messages not flowing**: Check topic matching
4. **Timer not stopping**: Ensure `clearInterval()` in close handler

## Contributing Guidelines

1. **Code Style**: Follow existing patterns
2. **Documentation**: Update README and this file
3. **Testing**: Add tests for new nodes
4. **Commits**: Clear, descriptive messages
5. **Pull Requests**: One feature per PR

## Version Control

**Current Version**: 0.1.0 (MVP)

**Semantic Versioning**:
- MAJOR: Breaking API changes
- MINOR: New features (backward compatible)
- PATCH: Bug fixes

## License

Apache-2.0 - See LICENSE file

---

**Last Updated**: October 28, 2025  
**Maintainer**: JPI Solutions
