export interface GateSubjectSeed {
  id: string;
  code: string;
  name: string;
  weightageMarks: number;
  color: string;
  groups: {
    title: string;
    topics: string[];
  }[];
}

/**
 * All 11 official GATE CS subjects:
 * General Aptitude + 10 core CS subjects (OS, DBMS, CN, COA, TOC,
 * Compiler Design, Algorithms, DS, Discrete Math, Digital Logic).
 */
export const GATE_CS_SYLLABUS: GateSubjectSeed[] = [
  {
    id: 'ga',
    code: 'GA',
    name: 'General Aptitude',
    weightageMarks: 15,
    color: '#10B981',
    groups: [
      {
        title: 'Verbal & Analytical',
        topics: ['Grammar & Sentence Completion', 'Reading Comprehension', 'Logical Deduction & Syllogisms', 'Seating & Puzzles'],
      },
      {
        title: 'Quantitative & Spatial',
        topics: ['Percentages, Ratios & Profit/Loss', 'Time, Speed & Work', 'Permutations, Combinations & Probability', 'Spatial Aptitude (Mirroring, Folding)'],
      },
    ],
  },
  {
    id: 'os',
    code: 'OS',
    name: 'Operating Systems',
    weightageMarks: 9,
    color: '#38BDF8',
    groups: [
      {
        title: 'Processes & Synchronization',
        topics: ['System Calls, Processes & Threads', 'CPU Scheduling Algorithms', 'Critical Section, Mutex & Semaphores', 'Deadlocks & Banker’s Algorithm'],
      },
      {
        title: 'Memory & Storage',
        topics: ['Paging, Segmentation & TLB', 'Virtual Memory & Page Replacement', 'Thrashing & Working Set Model', 'File Systems & Disk Scheduling'],
      },
    ],
  },
  {
    id: 'dbms',
    code: 'DBMS',
    name: 'Database Management Systems',
    weightageMarks: 8,
    color: '#A78BFA',
    groups: [
      {
        title: 'Modeling & Querying',
        topics: ['ER Model & Relational Schema', 'Relational Algebra & Tuple Calculus', 'SQL Queries, Joins & Subqueries'],
      },
      {
        title: 'Design & Internals',
        topics: ['Functional Dependencies & Normalization (1NF–BCNF)', 'Transactions & Conflict/View Serializability', 'Concurrency Control (2PL, Timestamp)', 'B / B+ Trees & File Organization'],
      },
    ],
  },
  {
    id: 'cn',
    code: 'CN',
    name: 'Computer Networks',
    weightageMarks: 8,
    color: '#22D3EE',
    groups: [
      {
        title: 'Data Link & Network Layer',
        topics: ['OSI/TCP-IP & Error Control (CRC, Hamming)', 'Flow Control (Stop-Wait, GBN, SR)', 'MAC Protocols (CSMA/CD, ALOHA)', 'IPv4 Subnetting, CIDR & NAT', 'Routing Algorithms (DV, LS, OSPF, BGP)'],
      },
      {
        title: 'Transport & Application',
        topics: ['TCP Flow, Congestion & State Machine', 'UDP & Socket Basics', 'DNS, HTTP, SMTP, DHCP & FTP'],
      },
    ],
  },
  {
    id: 'coa',
    code: 'COA',
    name: 'Computer Organization & Architecture',
    weightageMarks: 8,
    color: '#F59E0B',
    groups: [
      {
        title: 'Processor & Pipelining',
        topics: ['Addressing Modes & Machine Instructions', 'ALU, Control Unit (Hardwired/Microprogrammed)', 'Instruction Pipelining & Hazards', 'Speedup & Pipeline Stalls'],
      },
      {
        title: 'Memory & I/O',
        topics: ['Cache Mapping (Direct, Set, Fully Assoc.)', 'Cache Replacement & AMAT', 'Main Memory Interleaving & I/O Modes (DMA, Interrupts)'],
      },
    ],
  },
  {
    id: 'toc',
    code: 'TOC',
    name: 'Theory of Computation',
    weightageMarks: 8,
    color: '#EC4899',
    groups: [
      {
        title: 'Regular Languages',
        topics: ['DFA, NFA & Epsilon-NFA Equivalence', 'Regular Expressions & Arden’s Theorem', 'Pumping Lemma & Closure Properties', 'DFA Minimization'],
      },
      {
        title: 'CFG, PDA & Computability',
        topics: ['Context-Free Grammars & CNF/GNF', 'Pushdown Automata (DPDA vs NPDA)', 'Turing Machines & Variants', 'Decidability, Rice’s Theorem & Undecidability'],
      },
    ],
  },
  {
    id: 'cd',
    code: 'CD',
    name: 'Compiler Design',
    weightageMarks: 5,
    color: '#FB7185',
    groups: [
      {
        title: 'Front End',
        topics: ['Lexical Analysis & Tokenization', 'LL(1) Parsing, FIRST & FOLLOW', 'Bottom-Up Parsing (SLR, CLR, LALR)', 'Syntax-Directed Translation (S & L Attributed)'],
      },
      {
        title: 'Back End & Optimization',
        topics: ['Three-Address Code & Intermediate Rep.', 'Runtime Environments & Activation Records', 'Basic Blocks, Liveness & Data Flow Analysis'],
      },
    ],
  },
  {
    id: 'algo',
    code: 'ALGO',
    name: 'Algorithms',
    weightageMarks: 9,
    color: '#34D399',
    groups: [
      {
        title: 'Analysis & Paradigms',
        topics: ['Asymptotic Notation & Recurrences (Master Thm)', 'Sorting & Searching Algorithms', 'Divide & Conquer', 'Greedy Algorithms (MST, Huffman, Fractional Knapsack)', 'Dynamic Programming (LCS, Matrix Chain, Knapsack)'],
      },
      {
        title: 'Graph Algorithms',
        topics: ['BFS, DFS & Topological Sort', 'Shortest Paths (Dijkstra, Bellman-Ford, Floyd-Warshall)', 'Strongly Connected Components & Bridges'],
      },
    ],
  },
  {
    id: 'ds',
    code: 'DS',
    name: 'Data Structures & C',
    weightageMarks: 9,
    color: '#60A5FA',
    groups: [
      {
        title: 'C Programming & Linear DS',
        topics: ['Pointers, Arrays, Recursion & Scoping', 'Stacks & Queues (Applications)', 'Linked Lists (Single, Double, Circular)'],
      },
      {
        title: 'Non-Linear DS',
        topics: ['Binary Trees & Traversals', 'BST & AVL Trees', 'Binary Heaps & Priority Queues', 'Hashing & Collision Resolution'],
      },
    ],
  },
  {
    id: 'dm',
    code: 'DM',
    name: 'Discrete Mathematics',
    weightageMarks: 11,
    color: '#818CF8',
    groups: [
      {
        title: 'Logic & Sets',
        topics: ['Propositional & First-Order Logic', 'Sets, Relations, Posets & Lattices', 'Functions & Pigeonhole Principle'],
      },
      {
        title: 'Combinatorics & Graphs',
        topics: ['Counting, Recurrences & Generating Functions', 'Group Theory Basics (Monoids, Groups)', 'Graph Theory (Connectivity, Planar, Coloring, Matching)'],
      },
    ],
  },
  {
    id: 'dl',
    code: 'DL',
    name: 'Digital Logic',
    weightageMarks: 6,
    color: '#FBBF24',
    groups: [
      {
        title: 'Boolean & Combinational',
        topics: ['Number Systems & IEEE 754 Floating Point', 'Boolean Algebra & K-Map Minimization', 'MUX, DEMUX, Decoders, Encoders & Adders'],
      },
      {
        title: 'Sequential Circuits',
        topics: ['Latches & Flip-Flops (SR, JK, D, T)', 'Ripple & Synchronous Counters', 'Shift Registers & Finite State Machines'],
      },
    ],
  },
];
