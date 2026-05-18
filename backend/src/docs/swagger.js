// =============================================================================
// FILE: src/docs/swagger.js
// PURPOSE: OpenAPI 3.0 specification for the ImprimePe API.
//
// This file exports the full Swagger spec as a JS object.
// swagger-ui-express uses it to serve an interactive UI at /api/docs
//
// WHY DOCUMENT THE API?
//   - Frontend developers can explore endpoints without reading backend code
//   - New team members understand the system faster
//   - Auto-generates a "try it out" interface for manual testing
//   - Serves as a contract between frontend and backend
// =============================================================================

const config = require('../config/env');

const swaggerSpec = {
  openapi: '3.0.0',

  info: {
    title:       'ImprimePe Production Management API',
    version:     '1.0.0',
    description: `
REST API for ImprimePe — a printing company production management system.

**Key concepts:**
- \`order_tracking\` is the **source of truth** for current production state (not \`production_schedule\`)
- Orders progress through stages **sequentially** — no skipping allowed
- Protected endpoints require a **Bearer JWT token** from POST /auth/login

**Base URL:** \`http://localhost:3000/api\`
    `,
    contact: {
      name: 'ImprimePe Dev Team',
      email: 'dev@imprimepe.pe'
    }
  },

  servers: [
    { url: 'http://localhost:3000/api', description: 'Development server' },
    { url: 'https://api.imprimepe.pe/api', description: 'Production server' }
  ],

  // -- Security definitions --
  components: {
    securitySchemes: {
      BearerAuth: {
        type:         'http',
        scheme:       'bearer',
        bearerFormat: 'JWT',
        description:  'Get your token from POST /auth/login'
      }
    },

    // -- Reusable response schemas --
    schemas: {

      // Generic error response
      ErrorResponse: {
        type: 'object',
        properties: {
          error:   { type: 'boolean', example: true },
          message: { type: 'string',  example: 'Resource not found' },
          details: { type: 'array', items: { type: 'string' }, nullable: true,
                     example: ['"clientId" is required', '"printType" is required'] }
        }
      },

      // Pagination metadata
      Pagination: {
        type: 'object',
        properties: {
          total:   { type: 'integer', example: 42 },
          page:    { type: 'integer', example: 1 },
          limit:   { type: 'integer', example: 10 },
          pages:   { type: 'integer', example: 5 },
          hasNext: { type: 'boolean', example: true },
          hasPrev: { type: 'boolean', example: false }
        }
      },

      // Client
      Client: {
        type: 'object',
        properties: {
          id:          { type: 'integer', example: 1 },
          ruc:         { type: 'string',  example: '20512345671' },
          companyName: { type: 'string',  example: 'Distribuidora El Sol S.A.C.' },
          contactName: { type: 'string',  example: 'Carlos Quispe' },
          email:       { type: 'string',  example: 'carlos@elsol.pe' },
          phone:       { type: 'string',  example: '987654321' }
        }
      },

      // Order item (line item)
      OrderItem: {
        type: 'object',
        required: ['productName', 'productType', 'quantity', 'unitPrice'],
        properties: {
          productName: { type: 'string',  example: 'Event Flyer A5' },
          productType: { type: 'string',  enum: ['flyer','brochure','banner','poster','business_card','catalog','packaging','label','other'] },
          quantity:    { type: 'integer', example: 1000, minimum: 1 },
          widthCm:     { type: 'number',  example: 14.8 },
          heightCm:    { type: 'number',  example: 21.0 },
          paperType:   { type: 'string',  example: 'Couche 150gr' },
          colors:      { type: 'string',  example: '4+0' },
          finishing:   { type: 'string',  example: 'Matte lamination' },
          unitPrice:   { type: 'number',  example: 0.75, minimum: 0 },
          notes:       { type: 'string',  example: 'Full bleed, no border' }
        }
      },

      // Create order request body
      CreateOrderRequest: {
        type: 'object',
        required: ['clientId', 'printType', 'estimatedDeliveryDate', 'items'],
        properties: {
          clientId:              { type: 'integer', example: 1 },
          printType:             { type: 'string', enum: ['offset','digital','large_format','mixed'] },
          priority:              { type: 'string', enum: ['low','normal','high','urgent'], default: 'normal' },
          estimatedDeliveryDate: { type: 'string', format: 'date', example: '2026-05-15' },
          notes:                 { type: 'string', example: 'Rush job for product launch' },
          items: {
            type:     'array',
            minItems: 1,
            items:    { '$ref': '#/components/schemas/OrderItem' }
          }
        }
      },

      // Order (response)
      Order: {
        type: 'object',
        properties: {
          id:                    { type: 'integer', example: 3 },
          orderNumber:           { type: 'string',  example: 'ORD-2026-003' },
          status:                { type: 'string',  enum: ['draft','confirmed','in_production','quality_check','ready','delivered','cancelled'] },
          priority:              { type: 'string',  enum: ['low','normal','high','urgent'] },
          printType:             { type: 'string',  enum: ['offset','digital','large_format','mixed'] },
          estimatedDeliveryDate: { type: 'string',  format: 'date', example: '2026-04-07' },
          actualDeliveryDate:    { type: 'string',  format: 'date', nullable: true },
          totalAmount:           { type: 'number',  example: 8750.00 },
          notes:                 { type: 'string',  nullable: true },
          client:                { '$ref': '#/components/schemas/Client' },
          createdAt:             { type: 'string',  format: 'date-time' },
          updatedAt:             { type: 'string',  format: 'date-time' }
        }
      },

      // Production stage
      ProductionStage: {
        type: 'object',
        properties: {
          id:            { type: 'integer', example: 4 },
          name:          { type: 'string',  example: 'Printing' },
          sequenceOrder: { type: 'integer', example: 4 },
          estimatedDurationHours: { type: 'number', example: 6.0 }
        }
      },

      // Tracking record
      TrackingRecord: {
        type: 'object',
        properties: {
          id:          { type: 'integer', example: 15 },
          orderId:     { type: 'integer', example: 3 },
          status:      { type: 'string', enum: ['pending','in_progress','completed','skipped','blocked'] },
          startedAt:   { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          notes:       { type: 'string', nullable: true },
          stage:       { '$ref': '#/components/schemas/ProductionStage' }
        }
      },

      // Advance stage request
      AdvanceStageRequest: {
        type: 'object',
        required: ['orderId', 'stageId'],
        properties: {
          orderId:    { type: 'integer', example: 4 },
          stageId:    { type: 'integer', example: 1 },
          operatorId: { type: 'integer', example: 3, nullable: true },
          machineId:  { type: 'integer', example: 1, nullable: true },
          notes:      { type: 'string',  example: 'Starting design review' }
        }
      }
    }
  },

  // -- Endpoint definitions --
  paths: {

    // -------------------------------------------------------------------------
    // AUTH
    // -------------------------------------------------------------------------
    '/auth/login': {
      post: {
        tags:        ['Authentication'],
        summary:     'Login and get a JWT token',
        description: 'Authenticates a user and returns a JWT token valid for 8 hours. Include this token as `Authorization: Bearer <token>` on protected endpoints.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email:    { type: 'string', format: 'email', example: 'admin@imprimepe.pe' },
                  password: { type: 'string', minLength: 6,    example: 'Admin123!' }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        token:     { type: 'string', example: 'eyJhbGci...' },
                        expiresIn: { type: 'string', example: '8h' },
                        user: {
                          type: 'object',
                          properties: {
                            id:       { type: 'integer', example: 1 },
                            email:    { type: 'string',  example: 'admin@imprimepe.pe' },
                            fullName: { type: 'string',  example: 'System Administrator' },
                            role:     { type: 'string',  example: 'admin' }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          401: { description: 'Invalid credentials', content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } } },
          429: { description: 'Too many login attempts' }
        }
      }
    },

    // -------------------------------------------------------------------------
    // ORDERS
    // -------------------------------------------------------------------------
    '/orders': {
      get: {
        tags:    ['Orders'],
        summary: 'List all orders (paginated)',
        description: 'Returns a paginated list of orders with current production stage. Supports filtering and sorting.',
        parameters: [
          { name: 'page',    in: 'query', schema: { type: 'integer', default: 1 },    description: 'Page number' },
          { name: 'limit',   in: 'query', schema: { type: 'integer', default: 10, maximum: 100 }, description: 'Results per page' },
          { name: 'status',  in: 'query', schema: { type: 'string',  enum: ['draft','confirmed','in_production','quality_check','ready','delivered','cancelled'] }, description: 'Filter by status' },
          { name: 'priority',in: 'query', schema: { type: 'string',  enum: ['low','normal','high','urgent'] }, description: 'Filter by priority' },
          { name: 'sortBy',  in: 'query', schema: { type: 'string',  enum: ['created_at','estimated_delivery_date','total_amount','priority','status'], default: 'created_at' }, description: 'Sort field' },
          { name: 'order',   in: 'query', schema: { type: 'string',  enum: ['ASC','DESC'], default: 'DESC' }, description: 'Sort direction' }
        ],
        responses: {
          200: {
            description: 'Paginated order list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success:    { type: 'boolean' },
                    data:       { type: 'array', items: { '$ref': '#/components/schemas/Order' } },
                    pagination: { '$ref': '#/components/schemas/Pagination' }
                  }
                }
              }
            }
          }
        }
      },
      post: {
        tags:        ['Orders'],
        summary:     'Create a new order',
        description: 'Creates an order with one or more line items. Requires supervisor or admin role.',
        security:    [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { '$ref': '#/components/schemas/CreateOrderRequest' } } }
        },
        responses: {
          201: { description: 'Order created successfully' },
          400: { description: 'Validation error', content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } } },
          401: { description: 'Authentication required' },
          403: { description: 'Insufficient role (requires supervisor or admin)' },
          404: { description: 'Client not found' }
        }
      }
    },

    '/orders/{id}': {
      get: {
        tags:       ['Orders'],
        summary:    'Get full order details',
        description:'Returns complete order details including client info, all line items, and full tracking history.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Order ID' }],
        responses: {
          200: { description: 'Order details' },
          404: { description: 'Order not found', content: { 'application/json': { schema: { '$ref': '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },

    '/orders/{id}/tracking': {
      get: {
        tags:       ['Orders', 'Tracking'],
        summary:    'Get order tracking history',
        description:'Returns the complete stage-by-stage history of an order from start to finish.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'Order ID' }],
        responses: {
          200: {
            description: 'Tracking history',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        order:           { '$ref': '#/components/schemas/Order' },
                        stagesCompleted: { type: 'integer', example: 4 },
                        currentStage:    { '$ref': '#/components/schemas/TrackingRecord' },
                        history:         { type: 'array', items: { '$ref': '#/components/schemas/TrackingRecord' } }
                      }
                    }
                  }
                }
              }
            }
          },
          404: { description: 'Order not found' }
        }
      }
    },

    // -------------------------------------------------------------------------
    // TRACKING
    // -------------------------------------------------------------------------
    '/tracking': {
      post: {
        tags:        ['Tracking'],
        summary:     'Advance order to next production stage',
        description: `**Core workflow endpoint.**

Moves an order to the next production stage. Enforced rules:
- Stages must progress **sequentially** (no skipping)
- Previous \`in_progress\` stage is automatically marked \`completed\`
- Order status updates automatically based on stage
- When the final stage (Delivery) is reached, order becomes \`delivered\``,
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { '$ref': '#/components/schemas/AdvanceStageRequest' } } }
        },
        responses: {
          201: { description: 'Stage advanced successfully' },
          400: { description: 'Validation error or inactive operator/machine' },
          401: { description: 'Authentication required' },
          404: { description: 'Order, stage, operator, or machine not found' },
          409: { description: 'Order already delivered or cancelled' },
          422: { description: 'Stage sequence violation (cannot skip stages)' }
        }
      }
    },

    // -------------------------------------------------------------------------
    // PRODUCTION
    // -------------------------------------------------------------------------
    '/production/current': {
      get: {
        tags:    ['Production'],
        summary: 'Real-time production floor view',
        description: `Returns the current state of all active orders.
**Source of truth: \`order_tracking\` table** (not \`production_schedule\`).

Results are sorted by urgency: overdue → due soon → on track.`,
        responses: {
          200: {
            description: 'Current production snapshot',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success:      { type: 'boolean' },
                    asOf:         { type: 'string', format: 'date-time' },
                    totalActive:  { type: 'integer', example: 4 },
                    overdue:      { type: 'integer', example: 1 },
                    dueSoon:      { type: 'integer', example: 1 },
                    data:         { type: 'array' }
                  }
                }
              }
            }
          }
        }
      }
    },

    // -------------------------------------------------------------------------
    // ANALYTICS
    // -------------------------------------------------------------------------
    '/analytics/delays': {
      get: {
        tags:    ['Analytics'],
        summary: 'Delayed orders report',
        description: 'Returns all orders past their delivery deadline, with days overdue, current stage, and summary statistics.',
        responses: {
          200: {
            description: 'Delay report',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        totalDelayed:       { type: 'integer', example: 2 },
                        averageDaysOverdue: { type: 'number',  example: 3.5 },
                        byPriority:         { type: 'object' },
                        orders:             { type: 'array' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },

    // -------------------------------------------------------------------------
    // HEALTH
    // -------------------------------------------------------------------------
    '/health': {
      get: {
        tags:    ['System'],
        summary: 'Health check',
        description: 'Returns server health: DB connectivity, uptime, memory usage. Used by monitoring tools.',
        responses: {
          200: { description: 'Server is healthy' },
          503: { description: 'Server is degraded (DB unavailable)' }
        }
      }
    }
  },

  tags: [
    { name: 'Authentication', description: 'Login and JWT token management' },
    { name: 'Orders',         description: 'Order creation and retrieval' },
    { name: 'Tracking',       description: 'Production stage advancement — core workflow' },
    { name: 'Production',     description: 'Real-time production floor view' },
    { name: 'Analytics',      description: 'Reporting and delay analysis' },
    { name: 'System',         description: 'Health checks and monitoring' }
  ]
};

module.exports = swaggerSpec;
