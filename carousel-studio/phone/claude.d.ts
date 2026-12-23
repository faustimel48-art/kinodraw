interface ClaudeRuntime { use(name: string): Promise<any> } // eslint-disable-line @typescript-eslint/no-explicit-any
interface Window { claude?: ClaudeRuntime }
