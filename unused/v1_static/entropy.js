let entropy = 0;

export function updateEntropy(activity) {
    entropy += activity ? -0.002 : 0.001;
    entropy = Math.max(0, Math.min(entropy, 1));
    return entropy;
}
