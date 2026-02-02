// PDF Viewer Configuration
class PDFViewer {
    constructor() {
        this.pdfDoc = null;
        this.currentPage = 1;
        this.scale = 1.5;
        this.canvas = document.getElementById('pdf-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.printIframe = document.getElementById('print-iframe');
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.setupPDFJS();
        this.loadPDF();
    }
    
    setupEventListeners() {
        // Disable right-click
        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showNotification('Right-click is disabled');
        });
        
        // Disable save shortcuts
        document.addEventListener('keydown', (e) => {
            // Disable Ctrl+S, Cmd+S
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                this.showNotification('Saving is not allowed');
            }
            
            // Allow print shortcut (Ctrl+P)
            if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
                e.preventDefault();
                this.printAllPages();
            }
        });
        
        // Prevent dragging from canvas
        this.canvas.addEventListener('dragstart', (e) => {
            e.preventDefault();
            this.showNotification('Content cannot be dragged');
        });
        
        // Navigation buttons
        document.getElementById('prev-btn').addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.renderPage(this.currentPage);
            }
        });
        
        document.getElementById('next-btn').addEventListener('click', () => {
            if (this.pdfDoc && this.currentPage < this.pdfDoc.numPages) {
                this.currentPage++;
                this.renderPage(this.currentPage);
            }
        });
        
        // Print current page button
        document.getElementById('print-btn').addEventListener('click', () => {
            this.printCurrentPage();
        });
        
        // Print all pages button
        document.getElementById('print-all-btn').addEventListener('click', () => {
            this.printAllPages();
        });
        
    }
    
    setupPDFJS() {
        const pdfjsLib = window['pdfjs-dist/build/pdf'];
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        this.pdfjsLib = pdfjsLib;
    }
    
    loadPDF() {
        // Use a sample PDF for demonstration
        const pdfUrl = './demo copy.pdf';
        
        this.pdfjsLib.getDocument(pdfUrl).promise.then((pdf) => {
            this.pdfDoc = pdf;
            document.getElementById('total-pages').textContent = pdf.numPages;
            this.renderPage(this.currentPage);
        }).catch((error) => {
            console.error('Error loading PDF:', error);
            this.showFallbackContent();
        });
    }
    
    renderPage(pageNum) {
        if (!this.pdfDoc) return;

        this.pdfDoc.getPage(pageNum).then((page) => {

            const dpr = window.devicePixelRatio || 1;

            // Screen scale (keep this reasonable)
            const viewport = page.getViewport({ scale: this.scale });

            // High-res canvas for sharpness
            this.canvas.width = Math.floor(viewport.width * dpr);
            this.canvas.height = Math.floor(viewport.height * dpr);

            // Normal visual size
            this.canvas.style.width = `${viewport.width}px`;
            this.canvas.style.height = `${viewport.height}px`;

            // Scale drawing context
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            page.render({
                canvasContext: this.ctx,
                viewport
            }).promise.then(() => {
                document.getElementById('current-page').textContent = pageNum;
                this.updateButtonStates();
            });
        });
    }
    
    printCurrentPage() {
        if (!this.pdfDoc) {
            this.showNotification('No PDF loaded to print');
            return;
        }

        this.showNotification('Preparing page for printing...');

        const imageData = this.canvas.toDataURL('image/png');

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print Page ${this.currentPage}</title>
                <style>
                    @media print {
                        @page {
                            size: auto;
                            margin: 0;
                        }
                        body {
                            margin: 0;
                            padding: 0;
                        }
                        img {
                            width: 100%;
                            height: auto;
                            display: block;
                        }
                    }
                    body {
                        margin: 0;
                        padding: 0;
                    }
                </style>
            </head>
            <body>
                <img src="${imageData}" />
                <script>
                    window.onload = function () {
                        setTimeout(() => {
                            window.print();
                        }, 300);
                    };
                </script>
            </body>
            </html>
        `;

        const iframe = document.getElementById('print-frame');
        const iframeDoc = iframe.contentWindow.document;

        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();
    }


    
    async printAllPages() {
        if (!this.pdfDoc) {
            this.showNotification('No PDF loaded to print');
            return;
        }

        this.showNotification('Preparing pages for printing...');

        try {
            const PRINT_SCALE = 3;

            let htmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Print PDF</title>
                    <style>
                        @media print {
                            @page {
                                size: auto;
                                margin: 0;
                            }
                            body {
                                margin: 0;
                                padding: 0;
                            }
                            .page-container {
                                page-break-after: always;
                                width: 100%;
                            }
                            .page-container:last-child {
                                page-break-after: auto;
                            }
                            img {
                                width: 100%;
                                height: auto;
                                display: block;
                            }
                        }
                        body {
                            margin: 0;
                            padding: 0;
                        }
                    </style>
                </head>
                <body>
            `;

            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.imageSmoothingEnabled = true;
            tempCtx.imageSmoothingQuality = 'high';

            for (let i = 1; i <= this.pdfDoc.numPages; i++) {
                const page = await this.pdfDoc.getPage(i);
                const viewport = page.getViewport({ scale: PRINT_SCALE });

                tempCanvas.width = viewport.width;
                tempCanvas.height = viewport.height;

                tempCtx.setTransform(1, 0, 0, 1, 0, 0);

                await page.render({ canvasContext: tempCtx, viewport }).promise;

                htmlContent += `
                    <div class="page-container">
                        <img src="${tempCanvas.toDataURL('image/png')}" />
                    </div>
                `;
            }

            htmlContent += `
                <script>
                    window.onload = function () {
                        setTimeout(() => window.print(), 300);
                    };
                </script>
                </body>
                </html>
            `;

            const iframe = document.getElementById('print-frame');
            const iframeDoc = iframe.contentWindow.document;

            iframeDoc.open();
            iframeDoc.write(htmlContent);
            iframeDoc.close();

        } catch (err) {
            console.error(err);
            this.showNotification('Error preparing pages for print');
        }
    }


    
    updateButtonStates() {
        const prevBtn = document.getElementById('prev-btn');
        const nextBtn = document.getElementById('next-btn');
        
        prevBtn.disabled = this.currentPage <= 1;
        nextBtn.disabled = !this.pdfDoc || this.currentPage >= this.pdfDoc.numPages;
    }
    
    showFallbackContent() {
        this.canvas.style.display = 'none';
        const container = document.querySelector('.viewer-container');
        container.innerHTML = `
            <div style="text-align:center; color:white; margin-top:50px;">
                <h2>PDF Viewer Demo</h2>
                <div style="margin-top:30px; background:white; color:black; padding:30px; display:inline-block; border-radius:8px; max-width:700px; box-shadow: 0 5px 20px rgba(0,0,0,0.2);">
                    <h3 style="color: #2c3e50; margin-bottom: 20px;">Print All Pages Feature</h3>
                    
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin: 30px 0;">
                        <div style="text-align: center; padding: 15px; background: #e8f6f3; border-radius: 5px;">
                            <div style="font-size: 32px;">📄</div>
                            <h4>Single Page</h4>
                            <p style="font-size: 12px; color: #666;">Print current page only</p>
                        </div>
                        <div style="text-align: center; padding: 15px; background: #fef9e7; border-radius: 5px;">
                            <div style="font-size: 32px;">📚</div>
                            <h4>All Pages</h4>
                            <p style="font-size: 12px; color: #666;">Print all pages together</p>
                        </div>
                        <div style="text-align: center; padding: 15px; background: #f4ecf7; border-radius: 5px;">
                            <div style="font-size: 32px;">💾</div>
                            <h4>Save as PDF</h4>
                            <p style="font-size: 12px; color: #666;">Generate printable file</p>
                        </div>
                    </div>
                    
                    <div style="background: #eaf2f8; padding: 20px; border-radius: 5px; margin-top: 20px; border-left: 4px solid #3498db;">
                        <h4 style="margin-top: 0; color: #2c3e50;">How Print All Pages Works:</h4>
                        <ol style="text-align: left; margin: 15px 0; padding-left: 20px;">
                            <li>Click "Print All Pages" button</li>
                            <li>All PDF pages are rendered as images</li>
                            <li>A new window opens with all pages combined</li>
                            <li>Print dialog automatically appears</li>
                            <li>Select "Save as PDF" in printer options</li>
                        </ol>
                    </div>
                    
                    <div style="margin-top: 25px; padding: 15px; background: #fddede; border-radius: 5px; border: 1px solid #f5c6cb;">
                        <p style="margin: 0; color: #721c24;">
                            <strong>Note:</strong> Actual PDF content is not shown in this demo.<br>
                            In production, your PDF would be properly rendered and printed.
                        </p>
                    </div>
                </div>
            </div>
        `;
    }
    
    showNotification(message) {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }
}

// Initialize the PDF viewer when the page loads
document.addEventListener('DOMContentLoaded', () => {
    const pdfViewer = new PDFViewer();
});