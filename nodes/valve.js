/**
 * Valve Node
 * Simulates a control valve with adjustable position
 */

module.exports = function(RED) {
    function ValveNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'Valve';
        node.size = parseFloat(config.size) || 4; // inches
        node.cv = parseFloat(config.cv) || 50; // flow coefficient
        node.valveType = config.valveType || 'control'; // control or onoff
        node.position = parseFloat(config.initialPosition) || 0; // 0-100%
        
        // Handle incoming messages
        node.on('input', function(msg) {
            // Check if this is a position command
            if (msg.topic === 'position' || msg.topic === 'command') {
                // Update valve position
                const newPosition = parseFloat(msg.payload);
                if (!isNaN(newPosition)) {
                    node.position = Math.max(0, Math.min(100, newPosition));
                }
                return; // Don't process further, just update position
            }
            
            // Process state messages
            if (msg.topic === 'state' && msg.payload) {
                const upstreamState = msg.payload;
                
                // Calculate flow restriction based on valve position
                const flowRestriction = calculateFlowRestriction(
                    upstreamState.flowRate,
                    upstreamState.pressure,
                    node.cv,
                    node.position,
                    node.valveType
                );
                
                // Calculate downstream flow and pressure
                const downstreamFlow = flowRestriction.flowRate;
                const downstreamPressure = flowRestriction.pressure;
                
                // Create downstream state message
                const downstreamState = {
                    timestamp: upstreamState.timestamp,
                    pressure: downstreamPressure,
                    flowRate: downstreamFlow,
                    temperature: upstreamState.temperature,
                    sourceId: upstreamState.sourceId,
                    sourceTag: upstreamState.sourceTag,
                    valveTag: node.tag,
                    valvePosition: node.position,
                    pressureDrop: upstreamState.pressure - downstreamPressure
                };
                
                // Send downstream state
                const outputMsg = {
                    topic: 'state',
                    payload: downstreamState
                };
                
                node.send(outputMsg);
                
                // Update node status
                const statusColor = node.position > 90 ? 'green' : 
                                   node.position > 10 ? 'yellow' : 'red';
                node.status({
                    fill: statusColor,
                    shape: 'dot',
                    text: `${node.position.toFixed(0)}% open | ${downstreamFlow.toFixed(1)} bbl/d @ ${downstreamPressure.toFixed(0)} PSI`
                });
            }
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: `${node.position.toFixed(0)}% open - Waiting for fluid`
        });
        
        // Cleanup on close
        node.on('close', function() {
            node.status({});
        });
    }
    
    /**
     * Calculate flow restriction through valve
     * 
     * @param {number} upstreamFlow - Upstream flow rate in bbl/d
     * @param {number} upstreamPressure - Upstream pressure in PSI
     * @param {number} cv - Valve flow coefficient
     * @param {number} position - Valve position 0-100%
     * @param {string} valveType - 'control' or 'onoff'
     * @returns {object} {flowRate, pressure}
     */
    function calculateFlowRestriction(upstreamFlow, upstreamPressure, cv, position, valveType) {
        // For on/off valves, treat as fully open or fully closed
        let effectivePosition = position;
        if (valveType === 'onoff') {
            effectivePosition = position > 50 ? 100 : 0;
        }
        
        // If valve is closed, no flow
        if (effectivePosition === 0) {
            return {
                flowRate: 0,
                pressure: upstreamPressure // Full pressure upstream
            };
        }
        
        // If valve is fully open, minimal restriction
        if (effectivePosition === 100) {
            return {
                flowRate: upstreamFlow,
                pressure: upstreamPressure * 0.98 // 2% pressure drop when fully open
            };
        }
        
        // Partial opening - calculate restriction
        // Flow through valve: Q = Cv × position_factor × sqrt(ΔP)
        // Simplified: flow reduction proportional to position
        const positionFactor = effectivePosition / 100;
        
        // Flow is reduced by position factor
        const restrictedFlow = upstreamFlow * positionFactor;
        
        // Pressure drop increases as valve closes
        // When partially closed, more pressure drop
        const pressureDropFactor = 1 - (positionFactor * 0.8); // 0-80% pressure drop
        const pressureDrop = upstreamPressure * pressureDropFactor * 0.5; // Max 50% pressure drop
        const downstreamPressure = Math.max(0, upstreamPressure - pressureDrop);
        
        return {
            flowRate: restrictedFlow,
            pressure: downstreamPressure
        };
    }
    
    RED.nodes.registerType('valve', ValveNode);
};
