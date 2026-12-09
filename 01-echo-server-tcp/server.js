const net = require('net');
const readline = require('readline');

const PORT = Number(process.env.PORT) || 3000;
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS) || 5 * 60 * 1000;

// Stato globale del server
const stats = {
    totalConnections: 0,
    activeConnections: 0,
    totalBytesReceived: 0,
    totalBytesSent: 0,
    startTime: Date.now()
};
const clients = new Set();               // socket attivi

/** Invia una riga al client aggiornando le statistiche; se chiudi = true chiude dopo l'invio. */
function invia(socket, testo, chiudi = false) {
    const dati = testo + '\n';
    stats.totalBytesSent += Buffer.byteLength(dati);   // byte, non caratteri!
    if (chiudi) socket.end(dati);
    else socket.write(dati);
}

/**
 * Decide la risposta a una riga ricevuta.
 * Non sa nulla di socket: si puo' testare anche senza rete.
 * @returns {{ testo: string, chiudi?: boolean }}
 */
function rispondi(riga) {
    const comando = riga.trim().toLowerCase();
    // TODO: help, stats, quit/exit
	if(comando=='help'){
		return { testo: "Comandi disponibili: "+"\n"+"help  - Mostra questo messaggio"+"\n"+"stats - Mostra statistiche server"+"\n"+"quit  - Disconnetti dal server"
		};
	}
	if(comando=='stats'){
		return { testo: "Statistiche server"
			statistiche()
        	};
	}
	if(comando=='quit' || comando=='exit'){
		return { testo: "Arrivederci!"
			 chiudi: true
		};
	}
    return { testo: `Echo: ${riga}` };
}

const server = net.createServer((socket) => {
    const clientId = `${socket.remoteAddress}:${socket.remotePort}`;
    // TODO: aggiorna statistiche e clients, log, messaggio di benvenuto
	stats.totalConnections++;
	stats.activeConnections++;
	clients.add(socket);

	console.log("Benvenuto nell'Echo Server!");
	console.log("Il tuo ID e':  ${clientId}"+"\n");
	invia(socket, "Scrivi 'help' per i comandi."+"\n");

    socket.setTimeout(TIMEOUT_MS);

    // Conteggio dei byte ricevuti (Buffer: .length e' gia' in byte)
    socket.on('data', (chunk) => { stats.totalBytesReceived += chunk.length; });

    // readline divide lo stream TCP in righe complete
    const righe = readline.createInterface({ input: socket, crlfDelay: Infinity });
    righe.on('line', (riga) => {
        // TODO: ignora le righe vuote, chiama rispondi() e invia il risultato
	if (riga.trim()== ""){
		return;
	}
        const risposta= rispondi(riga);
        invia(socket, risposta.testo, risposta.chiudi);
    });

    socket.on('timeout', () => { /* TODO: avvisa e chiudi */
	invia(socket, "Timeout. Connessione chiusa.", true);
    });
    socket.on('error', (err) => { /* TODO: log, senza far cadere il server */
	console.error("Errore client ${clientId}:", err.message);
    });
    socket.on('close', () => { /* TODO: aggiorna statistiche e clients, log */
	stats.activeConnections--;
        clients.delete(socket);
        console.log("Client disconnesso: ${clientId}");
    });
});

server.on('error', (err) => { /* TODO: gestisci EADDRINUSE */
	if (err.code== "EADDRINUSE") {
        	console.error("La porta ${PORT} e' gia' in uso.");
   	} else {
        	console.error("Errore server:", err.message);
    	}
});
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server TCP in ascolto su 0.0.0.0:${PORT}`);
    console.log(`Test con: telnet localhost ${PORT}`);
});

process.on('SIGINT', () => {
    // TODO: stampa le statistiche finali
	console.log("\n"+"Chiusura server...");
	console.log(statistiche());

    // TODO: saluta e chiudi ogni socket in `clients`
	for (const socket of clients) {
        	invia(socket, "Server in chiusura. Arrivederci.", true);
    	}

    // TODO: server.close(() => { ... process.exit(0); })
	server.close(() => {
        console.log("Server chiuso correttamente.");
        process.exit(0);
});
