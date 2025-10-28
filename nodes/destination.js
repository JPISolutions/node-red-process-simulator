/**
 * Destination Node
 * Acts as a fluid sink with configurable backpressure
 */

module.exports = function(RED) {
    function DestinationNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'Destination';
        node.backpressure = parseFloat(config.backpressure) || 100; // PSI
        node.type = config.type || 'pipeline';
        
        // Statistics
        node.totalVolume = 0; // Accumulated volume in bbl
        node.lastTimestamp = null;
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload) {
                const state = msg.payload;
                
                // Calculate volume received since last message
                if (node.lastTimestamp && state.timestamp) {
                    const timeDelta = (state.timestamp - node.lastTimestamp) / 1000; // seconds
                    const volumeDelta = (state.flowRate / 86400) * timeDelta; // bbl (flowRate is bbl/d)
                    node.totalVolume += volumeDelta;
                }
                
                node.lastTimestamp = state.timestamp;
                
                // Update node status with current flow
                const flowRate = state.flowRate || 0;
                const pressure = state.pressure || 0;
                
                node.status({
                    fill: 'green',
                    shape: 'dot',
                    text: `Receiving: ${flowRate.toFixed(1)} bbl/d @ ${pressure.toFixed(0)} PSI`
                });
                
                // Optionally send acceptance confirmation
                // (for future backpressure feedback implementation)
                const confirmMsg = {
                    topic: 'acceptance',
                    payload: {
                        accepted: true,
                        backpressure: node.backpressure,
                        totalVolume: node.totalVolume,
                        destinationTag: node.tag
                    }
                };
                
                // Send on output (can be used for monitoring or feedback)
                node.send(confirmMsg);
            }
        });
        
        // Initialize status
        node.status({
            fill: 'grey',
            shape: 'ring',
            text: 'Waiting for fluid'
        });
        
        // Cleanup on close
        node.on('close', function() {
            node.status({});
        });
    }
    
    RED.nodes.registerType('destination', DestinationNode);
};
