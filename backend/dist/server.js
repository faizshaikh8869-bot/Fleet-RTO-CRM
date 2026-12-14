import app from './index.js';
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const server = app.listen(PORT, HOST, () => {
    console.log(`RTO CRM backend listening on ${HOST}:${PORT}`);
});
server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use — another backend instance is running. ` +
            `Stop it (Ctrl+C in its terminal) or start this one with a different PORT entirely (e.g. PORT=3002).`);
    }
    else {
        console.error('Server error:', err);
    }
    process.exit(1);
});
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    server.close(() => process.exit(0));
});
//# sourceMappingURL=server.js.map