/**
 * Vessel Node
 * Simulates a separator vessel with phase separation and level accumulation
 */

module.exports = function(RED) {
    function VesselNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'Vessel';
        node.volume = parseFloat(config.volume) || 100; // barrels
        node.height = parseFloat(config.height) || 10; // feet
        node.operatingPressure = parseFloat(config.operatingPressure) || 100; // PSI
        
        // Calculate diameter from volume and height
        // Volume (bbl) = π × r² × h / 5.615 (convert ft³ to bbl)
        const volumeFt3 = node.volume * 5.615;
        const area = volumeFt3 / node.height;
        node.diameter = 2 * Math.sqrt(area / Math.PI); // feet
        
        // Internal state - levels as percentages (0-100%)
        node.oilLevel = parseFloat(config.initialOilLevel) || 50;
        node.waterLevel = parseFloat(config.initialWaterLevel) || 30;
        node.gasLevel = 100 - node.oilLevel - node.waterLevel; // Remaining space
        
        // Volumes in barrels
        node.oilVolume = (node.oilLevel / 100) * node.volume;
        node.waterVolume = (node.waterLevel / 100) * node.volume;
        
        // Last update timestamp
        node.lastTimestamp = null;
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload) {
                const inletState = msg.payload;
                
                // Calculate time delta
                const currentTime = inletState.timestamp || Date.now();
                let timeDelta = 0;
                if (node.lastTimestamp) {
                    timeDelta = (currentTime - node.lastTimestamp) / 1000; // seconds
                }
                node.lastTimestamp = currentTime;
                
                if (timeDelta > 0) {
                    // Accumulate incoming fluid
                    // For simplified model: assume single-phase oil for now
                    const inletFlowBblPerSec = inletState.flowRate / 86400; // bbl/d to bbl/s
                    const volumeIn = inletFlowBblPerSec * timeDelta;
                    
                    // Add to oil volume (simplified - no separation yet)
                    node.oilVolume += volumeIn;
                    
                    // Calculate outlet flows (simplified - assume constant outlet)
                    // In reality, this would be controlled by downstream valves
                    const outletFlowRate = 50; // bbl/d (simplified)
                    const outletFlowBblPerSec = outletFlowRate / 86400;
                    const volumeOut = outletFlowBblPerSec * timeDelta;
                    
                    // Remove from oil volume
                    node.oilVolume = Math.max(0, node.oilVolume - volumeOut);
                    
                    // Ensure we don't exceed vessel capacity
                    const totalVolume = node.oilVolume + node.waterVolume;
                    if (totalVolume > node.volume) {
                        // Overflow - reduce oil volume
                        node.oilVolume = node.volume - node.waterVolume;
                    }
                    
                    // Calculate levels as percentages
                    node.oilLevel = (node.oilVolume / node.volume) * 100;
                    node.waterLevel = (node.waterVolume / node.volume) * 100;
                    node.gasLevel = 100 - node.oilLevel - node.waterLevel;
                }
                
                // Calculate vessel pressure (simplified)
                // Pressure = operating pressure + hydrostatic head
                const liquidLevel = node.oilLevel + node.waterLevel; // total liquid %
                const liquidHeight = (liquidLevel / 100) * node.height; // feet
                const hydrostaticPressure = liquidHeight * 0.433; // PSI (assuming water density)
                const vesselPressure = node.operatingPressure + hydrostaticPressure;
                
                // Create output state messages for each phase
                const gasOutlet = {
                    timestamp: currentTime,
                    pressure: vesselPressure,
                    flowRate: 0, // Simplified - no gas flow yet
                    temperature: inletState.temperature,
                    vesselTag: node.tag,
                    phase: 'gas'
                };
                
                const oilOutlet = {
                    timestamp: currentTime,
                    pressure: vesselPressure,
                    flowRate: 50, // Simplified constant
                    temperature: inletState.temperature,
                    vesselTag: node.tag,
                    phase: 'oil',
                    level: node.oilLevel
                };
                
                const waterOutlet = {
                    timestamp: currentTime,
                    pressure: vesselPressure,
                    flowRate: 0, // Simplified - no water flow yet
                    temperature: inletState.temperature,
                    vesselTag: node.tag,
                    phase: 'water',
                    level: node.waterLevel
                };
                
                // Send outputs: [gas, oil, water]
                node.send([
                    {topic: 'state', payload: gasOutlet},
                    {topic: 'state', payload: oilOutlet},
                    {topic: 'state', payload: waterOutlet}
                ]);
                
                // Update node status
                const statusColor = node.oilLevel > 80 ? 'red' : 
                                   node.oilLevel > 60 ? 'yellow' : 'green';
                node.status({
                    fill: statusColor,
                    shape: 'dot',
                    text: `Oil: ${node.oilLevel.toFixed(1)}% | Water: ${node.waterLevel.toFixed(1)}% | ${vesselPressure.toFixed(0)} PSI`
                });
            }
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: `Oil: ${node.oilLevel.toFixed(1)}% | Water: ${node.waterLevel.toFixed(1)}% - Waiting`
        });
        
        // Cleanup on close
        node.on('close', function() {
            node.status({});
        });
    }
    
    RED.nodes.registerType('vessel', VesselNode);
};
