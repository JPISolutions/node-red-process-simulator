/**
 * Pipe Node
 * Simulates fluid transport with pressure drop
 */

module.exports = function(RED) {
    function PipeNode(config) {
        RED.nodes.createNode(this, config);
        const node = this;
        
        // Store configuration
        node.tag = config.tag || config.name || 'Pipe';
        node.diameter = parseFloat(config.diameter) || 4; // inches
        node.length = parseFloat(config.length) || 1000; // feet
        node.roughness = parseFloat(config.roughness) || 0.0018; // dimensionless
        
        // Handle incoming state messages
        node.on('input', function(msg) {
            if (msg.topic === 'state' && msg.payload) {
                const upstreamState = msg.payload;
                
                // Calculate pressure drop (simplified)
                const pressureDrop = calculatePressureDrop(
                    upstreamState.flowRate,
                    node.diameter,
                    node.length,
                    node.roughness
                );
                
                // Calculate downstream pressure
                const downstreamPressure = Math.max(0, upstreamState.pressure - pressureDrop);
                
                // Create downstream state message
                const downstreamState = {
                    timestamp: upstreamState.timestamp,
                    pressure: downstreamPressure,
                    flowRate: upstreamState.flowRate,
                    temperature: upstreamState.temperature,
                    sourceId: upstreamState.sourceId,
                    sourceTag: upstreamState.sourceTag,
                    pipeTag: node.tag,
                    pressureDrop: pressureDrop
                };
                
                // Send downstream state
                const outputMsg = {
                    topic: 'state',
                    payload: downstreamState
                };
                
                node.send(outputMsg);
                
                // Update node status
                node.status({
                    fill: downstreamPressure > 0 ? 'green' : 'red',
                    shape: 'dot',
                    text: `${upstreamState.pressure.toFixed(0)} → ${downstreamPressure.toFixed(0)} PSI (ΔP: ${pressureDrop.toFixed(1)})`
                });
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
    
    /**
     * Calculate pressure drop using simplified Darcy-Weisbach equation
     * This is a basic approximation for demonstration purposes
     * 
     * @param {number} flowRate - Flow rate in bbl/d
     * @param {number} diameter - Pipe diameter in inches
     * @param {number} length - Pipe length in feet
     * @param {number} roughness - Pipe roughness coefficient
     * @returns {number} Pressure drop in PSI
     */
    function calculatePressureDrop(flowRate, diameter, length, roughness) {
        // Convert flow rate from bbl/d to ft³/s
        // 1 barrel = 5.615 ft³, 1 day = 86400 seconds
        const flowRateFt3s = (flowRate * 5.615) / 86400;
        
        // Convert diameter from inches to feet
        const diameterFt = diameter / 12;
        
        // Calculate pipe cross-sectional area (ft²)
        const area = Math.PI * Math.pow(diameterFt / 2, 2);
        
        // Calculate velocity (ft/s)
        const velocity = flowRateFt3s / area;
        
        // Simplified friction factor (Darcy-Weisbach)
        // For turbulent flow: f ≈ 0.25 / (log10(roughness/3.7 + 5.74/Re^0.9))^2
        // Using simplified approximation: f ≈ 0.02 to 0.04 for typical conditions
        const frictionFactor = 0.02 + (roughness * 10);
        
        // Darcy-Weisbach equation: ΔP = f × (L/D) × (ρ × v²/2)
        // Assuming fluid density ρ ≈ 50 lbm/ft³ (typical for oil)
        // Converting to PSI: multiply by (1/144) for ft² to in²
        const density = 50; // lbm/ft³
        const pressureDropPsf = frictionFactor * (length / diameterFt) * (density * Math.pow(velocity, 2) / 2);
        const pressureDropPsi = pressureDropPsf / 144;
        
        // Return pressure drop (minimum 0.1 PSI for very low flows)
        return Math.max(0.1, pressureDropPsi);
    }
    
    RED.nodes.registerType('pipe', PipeNode);
};
