import { addEdge, Background, Controls, ReactFlow, useEdgesState, useNodesState } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useMemo, useRef, useState } from 'react';
import AiNode from './AiNode';
import './App.css';
import DataSourceNode from './DataSourceNode';
import InputNode from './InputNode';
import MemoryNode from './MemoryNode';
import OutputNode from './OutputNode';
import ToolNode from './ToolNode';

const nodeTypes = {
  inputNode: InputNode,
  aiNode: AiNode,
  toolNode: ToolNode,
  memoryNode: MemoryNode,
  dataSourceNode: DataSourceNode,
  outputNode: OutputNode
};

const initialNodes = [
  { id: '1', type: 'inputNode', data: { label: '' }, position: { x: 250, y: 0 } },
  { id: '2', type: 'aiNode', position: { x: 250, y: 150 }, data: { prompt: '' } },
  { id: '3', type: 'outputNode', data: { label: 'Output will appear here' }, position: { x: 250, y: 350 } },
];

const initialEdges = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e2-3', source: '2', target: '3' },
];

const AppButton = ({ onClick, label, variant = 'primary', type = 'button' }) => (
  <button 
    className={`app-button app-button--${variant}`} 
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    }} 
    type={type}
  >
    {label}
  </button>
);


export default function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [output, setOutput] = useState("");

  // FIX 1: Define these functions BEFORE useMemo
  const handlePromptChange = useCallback((id, newPrompt) => {
    setNodes((nds) => nds.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, prompt: newPrompt } } : node
    ));
  }, [setNodes]);

  const handleLabelChange = useCallback((id, newLabel) => {
    setNodes((nds) => nds.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, label: newLabel } } : node
    ));
  }, [setNodes]);

  const handleOperationChange = useCallback((id, newOp) => {
    setNodes((nds) => nds.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, operation: newOp } } : node
    ));
  }, [setNodes]);

  const handleNoteChange = useCallback((id, newNote) => {
    setNodes((nds) => nds.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, note: newNote } } : node
    ));
  }, [setNodes]);

  const handleSourceChange = useCallback((id, newSource) => {
    setNodes((nds) => nds.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, sourceText: newSource } } : node
    ));
  }, [setNodes]);

  // FIX 2: useMemo now has access to the functions above
  const nodesWithHandlers = useMemo(() =>
    nodes.map((node) => {
      let updatedNode = { ...node };
      if (node.type === 'inputNode') {
        updatedNode.data = {
          ...node.data,
          onLabelChange: (val) => handleLabelChange(node.id, val)
        };
      } else if (node.type === 'aiNode') {
        updatedNode.data = {
          ...node.data,
          onPromptChange: (val) => handlePromptChange(node.id, val)
        };
      } else if (node.type === 'toolNode') {
        updatedNode.data = {
          ...node.data,
          onOperationChange: (val) => handleOperationChange(node.id, val)
        };
      } else if (node.type === 'memoryNode') {
        updatedNode.data = {
          ...node.data,
          onNoteChange: (val) => handleNoteChange(node.id, val)
        };
      } else if (node.type === 'dataSourceNode') {
        updatedNode.data = {
          ...node.data,
          onSourceChange: (val) => handleSourceChange(node.id, val)
        };
      }
      return updatedNode;
    }), [nodes, handleLabelChange, handlePromptChange, handleOperationChange, handleNoteChange, handleSourceChange]
  );

  const onConnect = useCallback((params) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

  const runWorkflow = async () => {
    if (edges.length === 0) {
      setOutput("Error: No connections! Please connect your blocks by dragging from one block's handle to another.");
      return;
    }

    setOutput("Processing...");
    console.log('Sending to backend:', { nodes, edges });

    try {
      const backendUrl = process.env.REACT_APP_BACKEND_URL || 'https://ai-backend-poorva.onrender.com';
      console.log('Backend URL:', backendUrl);

      const response = await fetch(backendUrl + '/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes, edges }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Backend error:', errorText);
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      console.log('Backend response:', data);
      const resultText = data.result || data.output;

      if (!resultText) {
        setOutput("Warning: Backend returned empty result. Check console for details.");
        return;
      }

      setOutput(resultText);

      setNodes((nds) => nds.map((node) =>
        node.type === 'outputNode' ? { ...node, data: { ...node.data, label: resultText } } : node
      ));

    } catch (err) {
      console.error('Workflow error:', err);
      setOutput(`Error: ${err.message}\n\nTip: Make sure your blocks are connected and you've filled in the required fields.`);
    }
  };

  const downloadFlow = () => {
    const flowData = JSON.stringify({ nodes, edges }, null, 2);
    const blob = new Blob([flowData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'my-ai-app.json';
    link.click();
  };

  const uploadRef = useRef(null);
  const importFlow = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setNodes(parsed.nodes || []);
      setEdges(parsed.edges || []);
      setOutput('Flow imported');
    } catch (e) {
      setOutput('Import failed: ' + e.message);
    }
  };

  const getNextNodePosition = () => {
    const column = nodes.length % 3;
    const row = Math.floor(nodes.length / 3);

    return {
      x: 120 + column * 240,
      y: 80 + row * 180,
    };
  };

  const addAIBlock = () => {
    const id = `ai-${Date.now()}`;
    const newNode = {
      id,
      type: 'aiNode',
      position: getNextNodePosition(),
      data: { prompt: '' },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const addToolBlock = () => {
    const id = `tool-${Date.now()}`;
    const newNode = {
      id,
      type: 'toolNode',
      position: getNextNodePosition(),
      data: { operation: 'uppercase' },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const addMemoryBlock = () => {
    const id = `mem-${Date.now()}`;
    const newNode = {
      id,
      type: 'memoryNode',
      position: getNextNodePosition(),
      data: { note: '' },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const addDataSourceBlock = () => {
    const id = `ds-${Date.now()}`;
    const newNode = {
      id,
      type: 'dataSourceNode',
      position: getNextNodePosition(),
      data: { sourceText: '' },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const resetFlow = () => {
    setNodes(initialNodes);
    setEdges(initialEdges);
    setOutput("");
  };

  const loadExample = () => {
    const exampleNodes = [
      { id: '1', type: 'inputNode', data: { label: 'Hello World' }, position: { x: 250, y: 0 } },
      { id: '2', type: 'aiNode', position: { x: 250, y: 150 }, data: { prompt: 'Translate this to Spanish' } },
      { id: '3', type: 'outputNode', data: { label: 'Output will appear here' }, position: { x: 250, y: 350 } },
    ];
    const exampleEdges = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e2-3', source: '2', target: '3' },
    ];
    setNodes(exampleNodes);
    setEdges(exampleEdges);
    setOutput("Example loaded! Click 'Run Flow' to see it work.");
  };

  const topBarActions = [
    { label: '+ Add AI Block', action: addAIBlock, variant: 'primary' },
    { label: '+ Add Tool', action: addToolBlock, variant: 'secondary' },
    { label: '+ Add Memory', action: addMemoryBlock, variant: 'success' },
    { label: '+ Data Source', action: addDataSourceBlock, variant: 'violet' },
  ];

  const mainActions = [
    { label: '💾 Download', action: downloadFlow, variant: 'primary' },
    { label: '⬆️ Upload', action: () => uploadRef.current && uploadRef.current.click(), variant: 'info' },
    { label: 'Load Example', action: loadExample, variant: 'secondary' },
    { label: 'Reset', action: resetFlow, variant: 'danger' },
    { label: 'Run Flow', action: runWorkflow, variant: 'success' },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-pill">LegoAI Studio</div>
          <div className="brand-subtitle">Visual AI workflow builder</div>
        </div>

        <div className="topbar-actions">
          {topBarActions.map(({ label, action, variant }) => (
            <AppButton key={label} onClick={action} label={label} variant={variant} />
          ))}
        </div>
      </header>

      <main className="page-main">
        <section className="hero-panel" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">Build with AI, visually</p>
            <h1 id="hero-title">Design, connect, and run AI workflows with LegoAI Studio.</h1>
            <p className="hero-text">
              Drag and drop AI blocks, memory modules, tools, and data sources to compose reusable workflows. Everything stays interactive and responsive across desktop, tablet, and mobile.
            </p>
          </div>
          <div className="hero-highlights">
            <div className="highlight-card">
              <strong>Instant feedback</strong>
              <span>Run workflows and inspect console output in real time.</span>
            </div>
            <div className="highlight-card">
              <strong>No-code control</strong>
              <span>Create AI pipelines without writing boilerplate.</span>
            </div>
            <div className="highlight-card">
              <strong>Responsive layout</strong>
              <span>Canvas and dashboard adapt cleanly to all screen sizes.</span>
            </div>
          </div>
        </section>

        <section className="flow-panel">
          <div className="flow-toolbar">
            <div>
              <p className="toolbar-title">Workspace</p>
              <p className="toolbar-description">Connect inputs, AI nodes, tools, memory, and outputs to shape your workflow.</p>
            </div>
            <div className="toolbar-actions">
              {mainActions.map(({ label, action, variant }) => (
                <AppButton key={label} onClick={action} label={label} variant={variant} />
              ))}
            </div>
          </div>

          <div className="flow-wrapper">
            <ReactFlow
              nodes={nodesWithHandlers}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              nodeTypes={nodeTypes}
              fitView
            >
              <Background color="#cbd5e1" gap={16} />
              <Controls />
            </ReactFlow>
          </div>

          <div className="console-panel">
            <div className="console-header">
              <span>Console Output</span>
              <span className="console-meta">
                Blocks: {nodes.length} • Connections: {edges.length}
                {edges.length === 0 && <span className="console-warning"> • No connections yet</span>}
              </span>
            </div>
            <pre className="console-body">{output || 'Ready to run. Type an input, add a prompt, then click Run Flow to see AI output.'}</pre>
          </div>
        </section>
      </main>

      <input
        type="file"
        ref={uploadRef}
        accept="application/json"
        style={{ display: 'none' }}
        onChange={(e) => importFlow(e.target.files?.[0])}
      />
    </div>
  );
}