package com.hb.homesite.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

/**
 * Garante que rotas do React Router (/hb-admin, /sentinel-warnings) funcionem
 * perfeitamente quando publicadas em producao na Hostinger.
 */
@Controller
public class SpaRoutingController {

    @RequestMapping(value = {"/hb-admin", "/sentinel-warnings", "/cornelius", "/errorcause", "/quem-somos", "/projetos"})
    public String forwardToIndex() {
        return "forward:/index.html";
    }
}
