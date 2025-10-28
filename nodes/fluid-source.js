/**
 * Fluid Source Node
 * Generates fluid with defined pressure, flow rate, and temperature
 */

module.exports = function(RED) {
    function FluidSourceNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'Source';
        node.flowRate = parseFloat(config.flowRate) || 100; // bbl/d
        node.pressure = parseFloat(config.pressure) || 1500; // PSI
        node.temperature = parseFloat(config.temperature) || 120; // °F
        
        // Handle incoming tick messages
        node.on('input', function(msg) {
            if (msg.topic === 'tick') {
                // Generate state message
                const state = {
                    timestamp: msg.payload.timestamp || Date.now(),
                    pressure: node.pressure,
                    flowRate: node.flowRate,
                    temperature: node.temperature,
                    sourceId: node.id,
                    sourceTag: node.tag
                };
                
                // Send state downstream
                const outputMsg = {
                    topic: 'state',
                    payload: state
                };
                
                node.send(outputMsg);
                
                // Update node status
                node.status({
                    fill: 'green',
                    shape: 'dot',
                    text: `${node.pressure} PSI @ ${node.flowRate} bbl/d`
                });
            }
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: 'Waiting for tick'
        });
        
        // Cleanup on close
        node.on('close', function() {
            node.status({});
        });
    }
    
    RED.nodes.registerType('fluid-source', FluidSourceNode);
};
